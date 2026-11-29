import { Schema, Types, HydratedDocument } from 'mongoose'
import type { DataRecord, ModelFor } from './utils'
import { DEFAULT_PRICE_VALUE_PCT } from '../constants'
import { categories, type Category, conditions, type Condition } from '@shared/enums'

/***************************************************
 * Types
 * =====
 */

interface PalletExpectedData {
  handle?: string
  cost?: number
  units?: number
  retailValue?: number
  priceValuePercentage?: number
  salePrice?: number
  category?: Category
  condition?: Condition
  isAnonymous?: boolean
  toBeListed?: boolean
  toBeProcessed?: boolean
}

type PalletExpected = HydratedDocument<PalletExpectedData>

export interface IncomingShipmentData {
  handle: string
  vendor: string
  transportationCost?: number
  source?: string
  category?: Category
  condition?: Condition
  totalUnits?: number
  priceValuePercentage?: number
  origin?: string
  carrier?: string
  arrivalDateExpected?: Date
  arrivalDate?: Date
  isPaidFor?: boolean
  isReceived?: boolean
  isReadyForTransportation?: boolean
  palletsExpected: PalletExpected[]
  palletsReceived: Types.ObjectId[]
  palletsConsolidated: Types.ObjectId[]
  packages: Types.ObjectId[]
  notes?: string
  isClosed?: boolean
  closedDate?: Date
  isDeleted?: boolean
  deletedDate?: Date
}

export type IncomingShipmentRecord = DataRecord<IncomingShipmentData>

export interface IncomingShipmentMethods {
  edit( data: Partial<IncomingShipmentData> ): Promise<IncomingShipment>
  getPalletExpectedById( id: Types.ObjectId ): PalletExpected | null
  getPalletExpectedByHandle( handle: string ): PalletExpected | null
  addPalletExpected( pallet: PalletExpectedData ): Promise<IncomingShipment>
  removePalletExpected( id: Types.ObjectId ): Promise<IncomingShipment>
  editPalletExpected( id: Types.ObjectId, data: Partial<PalletExpectedData> ): Promise<PalletExpected | null>
  receive(): Promise<IncomingShipment>
  unreceive(): Promise<IncomingShipment>
  addPalletReceived( palletId: Types.ObjectId ): Promise<IncomingShipment>
  receivePallet( palletId: Types.ObjectId ): Promise<IncomingShipment>
  removePalletReceived( palletId: Types.ObjectId ): Promise<IncomingShipment>
  addPalletConsolidated( palletId: Types.ObjectId ): Promise<IncomingShipment>
  removePalletConsolidated( palletId: Types.ObjectId ): Promise<IncomingShipment>
  addPackage( packageId: Types.ObjectId ): Promise<IncomingShipment>
  removePackage( packageId: Types.ObjectId ): Promise<IncomingShipment>
  close(): Promise<IncomingShipment>
  reopen(): Promise<IncomingShipment>
  delete(): Promise<IncomingShipment>
  undelete(): Promise<IncomingShipment>
  getCategory(): Category | undefined
}

export type IncomingShipmentVirtuals = {
  cost: number
}

export type IncomingShipment = HydratedDocument<IncomingShipmentData, IncomingShipmentMethods> & IncomingShipmentVirtuals &{
  palletsExpected: Types.DocumentArray<PalletExpected>
  palletsReceived: Types.Array<Types.ObjectId>
  palletsConsolidated: Types.Array<Types.ObjectId>
  packages: Types.Array<Types.ObjectId>
}

export type IncomingShipmentModel = ModelFor<IncomingShipmentData, IncomingShipmentMethods, IncomingShipment, IncomingShipmentRecord>

/******************************************************
 * Schema
 * ======
 */

function addPalletReceived( this: IncomingShipment, palletId: Types.ObjectId ) {
  this.palletsReceived.addToSet( palletId )
  return this.save()
}

export const incomingShipmentSchema = new Schema<IncomingShipmentData, IncomingShipmentModel, IncomingShipmentMethods, object, object, object, object, IncomingShipmentRecord, IncomingShipment>({
  handle: String,
  vendor: String,
  transportationCost: Number,
  source: String,
  category: { type: String, enum: categories },
  condition: { type: String, enum: conditions },
  totalUnits: Number,
  priceValuePercentage: Number,
  origin: String,
  carrier: String,
  arrivalDateExpected: Date,
  arrivalDate: Date,
  isPaidFor: Boolean,
  isReceived: Boolean,
  isReadyForTransportation: Boolean,
  palletsExpected: [ {
    handle: String,
    cost: Number,
    units: Number,
    retailValue: Number,
    priceValuePercentage: Number,
    salePrice: Number,
    category: { type: String, enum: categories },
    condition: { type: String, enum: conditions },
    isAnonymous: Boolean,
    toBeListed: Boolean,
    toBeProcessed: Boolean,
  } ],
  palletsReceived: [ {
    type: Schema.Types.ObjectId,
    ref: 'InventoryPallet'
  } ],
  palletsConsolidated: [ {
    type: Schema.Types.ObjectId,
    ref: 'InventoryPallet'
  } ],
  packages: [ {
    type: Schema.Types.ObjectId,
    ref: 'Package'
  } ],
  notes: String,
  isClosed: Boolean,
  closedDate: Date,
  isDeleted: Boolean,
  deletedDate: Date
},

{
  collection: 'incoming-shipments',
  timestamps: true,
  toJSON: { virtuals: true },
  methods: {
    edit: function( data: Partial<IncomingShipmentData> ) {

      if( data.priceValuePercentage ) { // set pallet PVR from shipment-level priceValuePercentage

        this.palletsExpected.forEach( p => p.priceValuePercentage = data.priceValuePercentage )

      }

      Object.assign( this, data )
      return this.save()
    },
    getPalletExpectedById: function( palletId: Types.ObjectId ) {
      return this.palletsExpected.id( palletId )
    },
    getPalletExpectedByHandle: function( palletHandle: string ) {
      const found = this.palletsExpected.find( p => p.handle === palletHandle )
      return found || null
    },
    addPalletExpected: function( pallet: PalletExpectedData ) {
      this.palletsExpected.push( pallet )
      return this.save()
    },
    removePalletExpected: function( palletId: Types.ObjectId ) {
      this.palletsExpected.pull( palletId )
      return this.save()
    },
    editPalletExpected: async function( palletId: Types.ObjectId, data: Partial<PalletExpectedData> ) {
      const pallet = this.palletsExpected.id( palletId )
      if( pallet ) {

        Object.assign( pallet, data )

        await this.save()
      }
      return pallet
    },
    receive: function() {
      this.isReceived = true
      this.arrivalDate = new Date()
      return this.save()
    },
    unreceive: function() {
      this.isReceived = false
      this.arrivalDate = undefined
      this.palletsReceived.splice(0, this.palletsReceived.length)
      return this.save()
    },
    addPalletReceived: addPalletReceived,
    receivePallet: addPalletReceived,
    removePalletReceived: function( palletId: Types.ObjectId ) {
      this.palletsReceived.pull( palletId )
      return this.save()
    },
    addPalletConsolidated: function( palletId: Types.ObjectId ) {
      this.palletsConsolidated.addToSet( palletId )
      return this.save()
    },
    removePalletConsolidated: function( palletId: Types.ObjectId ) {
      this.palletsConsolidated.pull( palletId )
      return this.save()
    },
    addPackage: function( pkdId: Types.ObjectId ) {
      this.packages.addToSet( pkdId )
      return this.save()
    },
    removePackage: function( pkdId: Types.ObjectId ) {
      this.packages.pull( pkdId )
      return this.save()
    },
    close: function() {
      this.isClosed = true
      this.closedDate = new Date()
      return this.save()
    },
    reopen: function() {
      this.isClosed = false
      this.closedDate = undefined
      return this.save()
    },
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
    getCategory: function() {

      if( this.category ) {
        return this.category
      }

      if( Array.isArray( this.palletsExpected ) && this.palletsExpected.length > 0 ) {

        const category = this.palletsExpected[0].category
        const allSameCategory = this.palletsExpected.every( p => p.category === category )

        if( allSameCategory ) {
          return category
        }

      }

    }
  }
})


/***********************
 * IncomingShipment virtuals
 *
 ******/


incomingShipmentSchema.virtual( 'cost' )
  .get( function() {

    return this.palletsExpected.reduce( ( sum, _pallet ) => {

      if( _pallet.cost ) {
        sum += _pallet.cost
      }

      return sum
    }, 0 )

  } )


/***********************
 * IncomingShipment pre hooks
 *
 ******/

incomingShipmentSchema.pre( 'validate', function() {

  if( !this.category ) {
    this.category = undefined
  }

  if( !this.condition ) {
    this.condition = undefined
  }

  if( Array.isArray(this.palletsExpected)  ) {

    this.palletsExpected.forEach( p => {

      if( !p.category ) {
        p.category = undefined
      }

      if( !p.condition ) {
        p.condition = undefined
      }

    } )

  }

} )

incomingShipmentSchema.pre( 'save', function() {

  if( !this.priceValuePercentage || this.priceValuePercentage < 0 ) {
    this.priceValuePercentage = DEFAULT_PRICE_VALUE_PCT
  }

  if( 'totalUnits' in this ) {

    if( this.totalUnits ) { // destroy pallet-level units if shipment-level units is set

      this.palletsExpected.forEach( p => p.set( { units: undefined } ) )

    }
    else { // unset shipment-level totalUnits if the data is falsey

      this.totalUnits = undefined

    }

  }

  if( this.category ) { // set pallet categories from shipment-level category

    this.palletsExpected.forEach( p => p.category = this.category )

  }

  if( this.condition ) { // set pallet conditions from shipment-level condition

    this.palletsExpected.forEach( p => p.condition = this.condition )

  }

  this.palletsExpected.forEach( p => {

    if( 'units' in p && !p.units ) { // unset pallet-level units if the data is falsey
      p.set( { units: undefined } )
    }

  })

} )
