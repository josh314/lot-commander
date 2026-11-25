import { Schema, Types, HydratedDocument } from 'mongoose'
import type { DataRecord, ModelFor } from './utils'
import { Package } from './package'
import { ServerError } from '../errors'


/***********************
 * Types
 * =========
 *
 ******/

export interface PickItemData {
  lineItemId: string // compare against order.lineItems[].id
  lineItemCount: number // iterated for each identical line item

  name: string
  sku: string
  lot?: Types.ObjectId
  productId: string
  productTitle: string
  variantId: string
  variantTitle: string

  bundleProductId?: string
  bundleProductTitle?: string
  bundleVariantId?: string
  bundleVariantTitle?: string

  units?: number

  shippingItem?: Types.ObjectId
  pkg?: Types.ObjectId
  isPicked: boolean
  pickedDate?: Date
}

export type PickItemRecord = DataRecord<PickItemData>

export interface PickItemMethods {
  pick( pkg?: Types.ObjectId | Package ): PickItem
  unpick(): Promise<PickItem>
}

export type PickItem = HydratedDocument<PickItemRecord, PickItemMethods>
export type PickItemArray = Types.DocumentArray<PickItem>

export type PickItemModel = ModelFor<PickItemData, PickItemMethods, PickItem, PickItemRecord>

/***********************
 * Schema
 * =========
 *
 ******/


export const pickItemSchema = new Schema<PickItemData, PickItemModel, PickItemMethods, object, object, object, object, PickItemRecord, PickItem>({

  lineItemId: { type: String, required: true }, // compare against order.lineItems[].id
  lineItemCount: { type: Number, required: true }, // iterated for each identical line item

  name: { type: String, required: true },
  sku: { type: String, required: true },
  lot: {
    type: Schema.Types.ObjectId,
    ref: 'Lot'
  },
  productId: { type: String, required: true },
  productTitle: { type: String, required: true },
  variantId: { type: String, required: true },
  variantTitle: { type: String, required: true },

  bundleProductId: String,
  bundleProductTitle: String,
  bundleVariantId: String,
  bundleVariantTitle: String,

  units: Number,

  shippingItem: Schema.Types.ObjectId, // compare against lot.shippingItems[]._id
  pkg: {
    type: Schema.Types.ObjectId,
    ref: 'Package'
  },
  isPicked: { type: Boolean, required: true, default: false },
  pickedDate: Date,

},

{
  methods: {
    pick: function( pkg?: Types.ObjectId | Package ) {
      this.isPicked = true
      this.pickedDate = new Date()

      if( pkg ) {
        this.pkg = pkg instanceof Types.ObjectId ? pkg : pkg._id
      }

      return this
    },
    unpick: async function() {

      if( this.pkg instanceof Types.ObjectId ) {
        throw new ServerError('pick-item unpick() requires `pkg` to already be populated')
      }

      this.isPicked = false
      this.pickedDate = undefined

      const pkg = this.pkg as Package | undefined
      if( pkg ) {
        await pkg.unfulfill()
      }
      this.pkg = undefined

      return this
    }
  }
}

)
