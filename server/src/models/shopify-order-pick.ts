import { Schema, Types, HydratedDocument } from 'mongoose'
import type { DataRecord, ModelFor } from './utils'
import type { Package } from './package'
import { pickItemSchema, type PickItem, type PickItemArray } from './pick-item'
import { ServerError } from '../errors'


/***********************
 * Types
 * =========
 *
 ******/

export interface ShopifyOrderPickData {
  order: Types.ObjectId,
  pickItems: PickItem[],

  isFinished?: boolean,
  finishedDate?: Date,

  isDeleted?: boolean,
  deletedDate?: Date,
}

export type ShopifyOrderPickRecord = DataRecord<ShopifyOrderPickData>

export interface ShopifyOrderPickMethods {
  delete(): Promise<ShopifyOrderPick>
  undelete(): Promise<ShopifyOrderPick>
  finish(): Promise<ShopifyOrderPick>
  unfinish(): Promise<ShopifyOrderPick>
  reset(): Promise<void>
  allItemsPicked(): boolean
  pickItem(pickItemId: Types.ObjectId, pkg?: Types.ObjectId | Package): PickItem | null
  unpickItem(pickItemId: Types.ObjectId): Promise<PickItem | null>
}

export type ShopifyOrderPick = HydratedDocument<ShopifyOrderPickRecord, ShopifyOrderPickMethods> & {
  pickItems: PickItemArray
}

export type ShopifyOrderPickModel = ModelFor<ShopifyOrderPickData, ShopifyOrderPickMethods, ShopifyOrderPick, ShopifyOrderPickRecord>

/***********************
 * Schema
 * ===============
 *
 ******/



export const shopifyOrderPickSchema = new Schema<ShopifyOrderPickData, ShopifyOrderPickModel, ShopifyOrderPickMethods, object, object, object, object, ShopifyOrderPickRecord, ShopifyOrderPick>({
  order: { // parent shopify order
    type: Schema.Types.ObjectId,
    ref: 'ShopifyOrder',
    required: true
  },
  pickItems: [ pickItemSchema ],

  isFinished: { type: Boolean, default: false, required: true },
  finishedDate: Date,

  isDeleted: { type: Boolean, default: false, required: true },
  deletedDate: Date,

},

{
  collection: 'shopify-order-picks',
  timestamps: true,
  methods: {
    delete: function() {
      this.isDeleted = true
      this.deletedDate = new Date()
      return this.save()
    },
    undelete: function() {
      this.isDeleted = false
      this.deletedDate = undefined
      return this.save()
    },
    finish: async function() {

      if( this.allItemsPicked() ) {
        this.isFinished = true
        this.finishedDate = new Date()
        await this.save()
      }

      return this
    },
    unfinish: function() {
      this.isFinished = false
      this.finishedDate = undefined
      return this.save()
    },
    reset: async function() {
      await this.populate({ path: 'pickItems.pkg' })

      const snapshot = this.pickItems.map(item => {
        const pkgDoc = (item.pkg instanceof Types.ObjectId) ? undefined : (item.pkg as Package | undefined)
        return {
          pickItem: item.toObject(),
          pkgDoc,
          pkgData: pkgDoc?.toObject()
        }
      })

      const results = await Promise.allSettled(this.pickItems.map(item => item.unpick()))

      if (results.some(r => r.status === 'rejected')) {
        await Promise.all(snapshot.map(async ({ pickItem, pkgDoc, pkgData }, i) => {
          this.pickItems[i].set(pickItem)
          if (pkgDoc && pkgData) {
            pkgDoc.set(pkgData)
            await pkgDoc.save()
          }
        }))
        throw new ServerError('reset() failed for one or more pick items; state restored')
      }
    },
    allItemsPicked: function() {
      for( const pickItem of this.pickItems ) {
        if( !pickItem.isPicked ) {
          return false
        }
      }
      return true
    },
    pickItem:function( pickItemId, pkg ) {

      const pickItem = this.pickItems.id( pickItemId )

      if( pickItem ) {

        pickItem.pick( pkg )

      }

      return pickItem
    },
    unpickItem: async function( pickItemId ) {

      const pickItem = this.pickItems.id( pickItemId )

      if( pickItem ) {

        await this.populate({
          path: 'pickItems.pkg'
        })

        await pickItem.unpick()

      }

      return pickItem
    }

  }
})