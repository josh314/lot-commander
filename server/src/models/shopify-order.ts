import { Schema, Types, HydratedDocument } from 'mongoose'
import type { DataRecord, ModelFor } from './utils'

import { displayFulfillmentStatusEnum, type DisplayFulfillmentStatus } from '@shared/enums'

/***********************
 * LineItem
 * ========
 *
 ******/

interface LineItemData {
  id: string
  name: string
  sku?: string
  quantity: number
  unfulfilledQuantity: number
  product?: {
    id: string
    title: string
    tags?: string[]
    metafields?: {
      'lot:estimatedRetailValue'?: number
      'lot:totalUnits'?: number
    }
    vendor?: string
  }
  variant: {
    id: string
    title: string
  }
  itemPrice: number
  discount?: number
}

interface LineItemMethods {
  hasTag: (tag: string) => boolean
  getVendor: () => string | null
}

interface LineItemVirtuals {
  units: number | undefined
}

type LineItem = HydratedDocument<LineItemData, LineItemMethods> & LineItemVirtuals

export const lineItemSchema = new Schema<LineItemData, object, LineItemMethods>({

  id: String, // graphQL ids
  name: String,
  sku: String,
  quantity: Number,
  unfulfilledQuantity: Number,
  product: {
    id: String,
    title: String,
    tags: [ String ],
    metafields: {
      'lot:estimatedRetailValue': Number,
      'lot:totalUnits': Number,
    },
    vendor: String,
  },
  variant: {
    id: String,
    title: String,
  },
  itemPrice: Number,
  discount: Number,

},

{
  methods: {
    hasTag: function(tag: string) {
      if( this.product && Array.isArray( this.product.tags ) ) {
        return this.product.tags.includes( tag )
      }

      return false
    },
    getVendor: function() {
      return (this.product && this.product.vendor) || null
    }
  }
}

)

lineItemSchema.virtual( 'units' )
  .get( function() {

    if( this.product && this.product.metafields && this.product.metafields[ 'lot:totalUnits' ] ) {
      return this.product.metafields[ 'lot:totalUnits' ]
    }
    else if(
      this.variant &&
      this.variant.title &&
      parseInt( this.variant.title ) === parseInt( this.variant.title ) // This bizarre-ass check filters out NaN, because NaN!==NaN
    ) {

      return parseInt( this.variant.title )

    }
    else if( this.name.match(/- ([0-9]+)/) ) {
      return parseInt( this.name.match(/- ([0-9]+)/)![1] )
    }

  } )

/***********************
 * ShopifyOrder
 * ============
 *
 ******/

export interface ShopifyOrderData {
  id: string
  name: string
  createdAt: Date
  displayFulfillmentStatus: DisplayFulfillmentStatus
  closed: boolean
  cancelledAt?: Date
  lineItems: LineItem[]
  orderPick?: Types.ObjectId
}

export type ShopifyOrderRecord = DataRecord<ShopifyOrderData>

interface ShopifyOrderMethods {
  removeOrderPick: () => Promise<ShopifyOrder>
}

interface ShopifyOrderVirtuals {
  toBeFulfilled: boolean
}

export type ShopifyOrder = HydratedDocument<ShopifyOrderData, ShopifyOrderMethods> & ShopifyOrderVirtuals & {
  lineItems: Types.DocumentArray<LineItem>
}

export type ShopifyOrderModel = ModelFor<ShopifyOrderData, ShopifyOrderMethods, ShopifyOrder, ShopifyOrderRecord>


export const shopifyOrderSchema = new Schema<ShopifyOrderData, ShopifyOrderModel, ShopifyOrderMethods, object, object, object, object, ShopifyOrderRecord, ShopifyOrder>({
  id: String, // graphQL ids
  name: String,
  createdAt: Date,
  displayFulfillmentStatus: { type: String, enum: displayFulfillmentStatusEnum },
  closed: Boolean,
  cancelledAt: Date,
  lineItems: [ lineItemSchema ],
  orderPick: { // parent shopify order
    type: Schema.Types.ObjectId,
    ref: 'ShopifyOrderPick'
  },
},

{
  collection: 'shopify-orders',
  timestamps: true,
  methods: {
    removeOrderPick: function() {
      this.orderPick = undefined
      return this.save()
    }
  }
})

export const statusesToBeFulfilled: readonly DisplayFulfillmentStatus[] = [
  'IN_PROGRESS',
  'OPEN',
  'PARTIALLY_FULFILLED',
  'PENDING_FULFILLMENT',
  'UNFULFILLED',
] as const

shopifyOrderSchema.virtual( 'toBeFulfilled' )
  .get( function() {

    if( !this.cancelledAt && !this.closed ) {

      return statusesToBeFulfilled.includes( this.displayFulfillmentStatus )

    }

    return false

  } )
