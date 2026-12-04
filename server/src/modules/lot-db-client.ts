import{ Types } from 'mongoose'

import { setProp } from '../utils'
import { lotStatuses, type LotStatus } from '@shared/enums'
import * as helpers from '../helpers'
import type { SortDir } from '@shared/api'

import type { LotModel, LotData, MediaType, ThirdPartyManifest } from '../models/lot'
import type { LotMediaData } from '../models/lot-media'
import type { CountCommander } from './count-commander'

import {
  ResourceNotFoundError,
  IllegalActionError,
} from '../errors'

export const DEFAULT_PAGE_SIZE = 20

interface LotQueryFilterParams {
  handle?: string | RegExp
  lotNumber?: number
  status?: LotStatus
}

interface LotQueryFilter {
  isDeleted: boolean
  handle?: string | RegExp
  lotNumber?: number
  status?: LotStatus
}

interface PopulateOptions {
  populate?: string[]
}

const lotQueryFilter = ( { handle, lotNumber, status }: LotQueryFilterParams ) => {

  const filter: LotQueryFilter = {
    isDeleted: false,
  }

  if ( handle ) {
    filter.handle = handle
  }

  if( lotNumber ) {
    filter.lotNumber = lotNumber
  }

  if( status ) {
    filter.status = status
  }

  return filter

}

export class LotDbClient {

  constructor( private Lot: LotModel, private countCommander: CountCommander ) {}

  countLots( filterParams: LotQueryFilterParams ) {
    const filter = lotQueryFilter( filterParams )
    return this.Lot.countDocuments( filter )
  }

  listLots( { num, skip, sort, sortDir, filterParams }: { num?: number, skip?: number, sort?: string, sortDir?: SortDir, filterParams: LotQueryFilterParams } ) {
    const filter = lotQueryFilter( filterParams )

    let sortField

    if ( sort ) {
      sortField = sort
    }
    else {
      sortField = 'createdAt'
    }

    const sortParams = {
      [ sortField ] : sortDir || 1
    }

    if( sortField !== 'createdAt' ) {
      sortParams.createdAt = -1
    }

    const q = this.Lot.find( filter ).skip( skip || 0 ).limit( num || DEFAULT_PAGE_SIZE ).sort( sortParams )

    return q.exec()
  }

  getLotById( lotId: string | Types.ObjectId, { populate } : PopulateOptions = {} ) {

    const findDoc = {
      _id: lotId,
      isDeleted: false
    }

    let q = this.Lot.findOne( findDoc )

    if( populate ) {
      q = helpers.appendPopulationQueries( q, populate )
    }

    return q.exec()
  }

  async getLotOrThrow( lotId: string | Types.ObjectId, { populate } : PopulateOptions = {} ) {

    const lot = await this.getLotById( lotId, { populate } )

    if( !lot ) {
      throw new ResourceNotFoundError( { type: 'lot', id: lotId } )
    }

    return lot
  }

  getLotByHandle( lotHandle: string, { populate } : PopulateOptions = {} ) {

    const findDoc = {
      handle: lotHandle,
      isDeleted: false
    }

    let q = this.Lot.findOne( findDoc )

    if( populate ) {
      q = helpers.appendPopulationQueries( q, populate )
    }

    return q.exec()

  }

  getLotsByHandles( handles: string[], { populate } : PopulateOptions = {} ) {

    const findDoc = {
      handle: { $in: handles },
      isDeleted: false
    }

    let q = this.Lot.find( findDoc )

    if( populate ) {
      q = helpers.appendPopulationQueries( q, populate )
    }

    return q.exec()

  }

  async createLot( _data: LotData ) {

    const existingLot = await this.getLotByHandle( _data.handle )

    if( existingLot ) {
      throw new IllegalActionError(`Lot with handle ${ _data.handle } already exists.`, 'DUPLICATE_LOT_HANDLE')
    }

    if( !_data.status ) {
      _data.status = lotStatuses[0]
    }

    if( typeof _data.isDeleted !== 'boolean' ) {
      _data.isDeleted = false
    }

    if( !_data.lotNumber ) {
      const counter = await this.countCommander.incrementCounter( 'pallet-lots' , 1 )

      if( !counter || typeof counter.count !== 'number' ) {
        throw new Error('Failed to generate lot number.')
      }
      _data.lotNumber = counter.count
    }

    const newLot = new this.Lot( _data )

    return newLot.save()
  }

  async editLot( lotId: string | Types.ObjectId, editDocument: Partial<LotData> ) {

    const lot = await this.getLotOrThrow( lotId )

    const cleanedEditDocument: Partial<LotData> = {} // we'll remove any unchanged fields
    const edits: { path: keyof LotData, oldValue: unknown, newValue: unknown }[] = []

    for( const key of Object.keys( editDocument ) as (keyof LotData)[] ) {
      const oldValue = lot[ key ]
      const newValue = editDocument[ key ]

      if( oldValue === newValue ) continue

      edits.push( { path: key, oldValue, newValue } )
      setProp( cleanedEditDocument, key, newValue )
    }

    if( edits.length <= 0 ) {
      return {}
    }

    await lot.edit( cleanedEditDocument )

    return { lot, edits }

  }


  async deleteLot(lotId: string | Types.ObjectId) {
    
    const lot = await this.getLotOrThrow( lotId )
    lot.isDeleted = true
    return lot.save()

  }

  async addMedia( lotId: string | Types.ObjectId, media: LotMediaData, mediaType: MediaType ) {

    const lot = await this.getLotOrThrow( lotId )

    return lot.addMedia( media, mediaType )

  }

  async addMultipleMedia( lotId: string | Types.ObjectId, media: LotMediaData[], mediaType: MediaType ) {

    const lot = await this.getLotOrThrow( lotId )

    for( const m of media ) {
      await lot.addMedia( m, mediaType, { save: false } )
    }

    return lot.save()

  }

  async setPrimaryMedia( lotId: string | Types.ObjectId, mediaId: string | Types.ObjectId, mediaType: MediaType ) {

    const lot = await this.getLotOrThrow( lotId )

    return lot.setPrimaryMedia( mediaId, mediaType )

  }

  async removeMedia( lotId: string | Types.ObjectId, mediaId: string | Types.ObjectId, mediaType: MediaType ) {

    const lot = await this.getLotOrThrow( lotId )

    return lot.removeMedia( mediaId, mediaType )

  }

  async add3pManifest( lotId: string | Types.ObjectId, manifestData: ThirdPartyManifest ) {

    const lot = await this.getLotOrThrow( lotId )

    if(!lot.thirdPartyManifests) {
      lot.thirdPartyManifests = []
    }
    lot.totalUnits = ( lot.totalUnits || 0 ) + (manifestData.totalUnits || 0)
    lot.thirdPartyManifests.push(manifestData)

    return lot.save()
  }

  async generateLotNumber( lotId: string | Types.ObjectId ) {

    const lot = await this.getLotOrThrow( lotId )

    if( !lot.lotNumber ) {

      const counter = await this.countCommander.incrementCounter( 'pallet-lots' , 1 )

      if( !counter || typeof counter.count !== 'number' ) {
        throw new Error('Failed to generate lot number.')
      }

      lot.lotNumber = counter.count

      return lot.save()

    }
    else {
      return lot
    }

  }

}


