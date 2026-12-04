import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { MongoMemoryServer } from 'mongodb-memory-server'
import {
  Types,
  Connection,
  createConnection,
} from 'mongoose'


import * as enums from '@shared/enums'
import { lotSchema, type LotData, type LotModel } from '../models/lot'
import { type LotMediaData } from '../models/lot-media'
import { inventoryPalletSchema, type InventoryPalletData, type InventoryPalletModel } from '../models/inventory-pallet'
import { LotDbClient, DEFAULT_PAGE_SIZE } from './lot-db-client'

import { ResourceNotFoundError, IllegalActionError } from '../errors'

import { CountCommander } from './count-commander'

let mongod: MongoMemoryServer
let connection: Connection
let Lot: LotModel
let InventoryPallet: InventoryPalletModel
let lotDb: LotDbClient

let count = 0;
const mockCountCommander = {
  getCounter: async ( _s: string ) => Promise.resolve( count ),
  incrementCounter: async ( _handle: string, increment: number ) => {
    count += increment
    return Promise.resolve( { count } )
  },
} as unknown as CountCommander

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  connection = await createConnection(mongod.getUri()).asPromise()
  Lot = connection.model<LotData, LotModel>('Lot', lotSchema)
  InventoryPallet = connection.model<InventoryPalletData, InventoryPalletModel>('InventoryPallet', inventoryPalletSchema)
  lotDb = new LotDbClient( Lot, mockCountCommander )
})

afterAll(async () => {
  await connection.close()
  await mongod.stop()
})

describe('countLots', () => {

  const sampleLotsData = [
    {
      handle: 'a-2',
    },
    {
      handle: 'b-1'
    },
    {
      handle: 'a-1'
    },
  ]

  beforeAll(async () => {

    for( const ld of sampleLotsData ) {

      const lot = new Lot( ld )
      await lot.save()

    }

  })

  afterAll(async () => {
    await Lot.deleteMany({})
  })

  it('should return the correct count with no filters', async () => {
    const count = await lotDb.countLots( {} )
    expect(count).toBe(sampleLotsData.length)
  })

  it('should return the correct count with a filter - string', async () => {
    const count = await lotDb.countLots( { handle: 'a-1' } )
    expect(count).toBe(1)
  })

  it('should return the correct count with a filter - RegeExp', async () => {
    const count = await lotDb.countLots( { handle: /a-/ } )
    expect(count).toBe(2)
  })

})

describe( 'listLots', () => {

  beforeAll(async () => {

    const sampleLotsData = [
      {
        handle: 'a-2',
      },
      {
        handle: 'c-1'
      },
      {
        handle: 'd-2'
      },
      {
        handle: 'a-1'
      },
      {
        handle: 'd-1'
      },
      ...Array.from({ length: 50 }, (_, i) => ({ handle: `b-${i+1}` })),
    ]

    for( const ld of sampleLotsData ) {

      const lot = new Lot( ld )
      await lot.save()

    }

  })

  afterAll(async () => {
    await Lot.deleteMany({})
  })

  it('should return the correct list with no filters with default page size and default sort by createdAt (ascending)', async () => {
    const lots = await lotDb.listLots( { filterParams: {} } )
    expect(lots).toHaveLength(DEFAULT_PAGE_SIZE)
    for( let i = 0; i < lots.length - 1; i++ ) {
      expect(lots[i].createdAt.getTime()).toBeLessThanOrEqual(lots[i+1].createdAt.getTime())
    }
  })

  it('should return the correct list with a filter', async () => {
    const lots = await lotDb.listLots( { filterParams: { handle: /a-/ } } )
    expect(lots).toHaveLength(2)
    expect(lots[0].handle).toBe('a-2')
    expect(lots[1].handle).toBe('a-1')
  })

  it('should return the correct list with sorting applied', async () => {
    const lots = await lotDb.listLots( { filterParams: {}, sort: 'handle' } )
    expect(lots).toHaveLength(DEFAULT_PAGE_SIZE)
    expect(lots[0].handle).toBe('a-1')
    expect(lots[1].handle).toBe('a-2')
    expect(lots[2].handle).toBe('b-1')
  })

  it('should return the correct list with sorting applied - reversed', async () => {
    const lots = await lotDb.listLots( { filterParams: {}, sort: 'handle', sortDir: -1 } )
    expect(lots).toHaveLength(DEFAULT_PAGE_SIZE)
    expect(lots[0].handle).toBe('d-2')
    expect(lots[1].handle).toBe('d-1')
    expect(lots[2].handle).toBe('c-1')
  })

  it('should return the correct list with `num` applied', async () => {
    const lots = await lotDb.listLots( { filterParams: {}, num: 10, skip: 0 } )
    expect(lots).toHaveLength(10)
  })

  it('should return the correct list with `skip` applied', async () => {
    const lots = await lotDb.listLots( { sort: 'handle', filterParams: {}, skip: 2 } )
    expect(lots).toHaveLength(DEFAULT_PAGE_SIZE)
    expect(lots[0].handle).toBe('b-1')
  })

})

describe('getLotById', () => {

  afterAll(async () => {
    await Lot.deleteMany({})
  })

  it('get lot by ID successfully', async () => {
    const lot = new Lot({ handle: 'test-lot' })
    await lot.save()
    const foundLot = await lotDb.getLotById(lot._id)
    expect(foundLot).not.toBeNull()
    expect(foundLot?.handle).toBe('test-lot')
  })

  it('should return null if the lot does not exist', async () => {
    const foundLot = await lotDb.getLotById(new Types.ObjectId())
    expect(foundLot).toBeNull()
  })

  it('should not return a lot that is marked as deleted', async () => {
    const lot = new Lot({ handle: 'deleted-lot', isDeleted: true })
    await lot.save()
    const foundLot = await lotDb.getLotById(lot._id)
    expect(foundLot).toBeNull()
  })

  it('should return a lot with a populated field if requested', async () => {
    const pallet = new InventoryPallet({})
    await pallet.save()
    const lot = new Lot({ handle: 'populated-lot', pallet: pallet._id })
    await lot.save()

    const foundLot = await lotDb.getLotById(lot._id, { populate: ['pallet'] })
    expect(foundLot).not.toBeNull()
    expect(foundLot?.pallet).not.toBeNull()
    expect(foundLot?.pallet!._id.toString()).toBe(pallet._id.toString())
  })

})

describe('getLotOrThrow', () => {

  afterAll(async () => {
    await Lot.deleteMany({})
  })

  it('should return the lot if it exists', async () => {
    const lot = new Lot({ handle: 'test-lot' })
    await lot.save()
    const foundLot = await lotDb.getLotOrThrow(lot._id)
    expect(foundLot).not.toBeNull()
    expect(foundLot?.handle).toBe('test-lot')
  })

  it('should throw an error if the lot does not exist', async () => {
    await expect(lotDb.getLotOrThrow(new Types.ObjectId())).rejects.toThrow(ResourceNotFoundError)
  })

})

describe('getLotByHandle', () => {

  afterAll(async () => {
    await Lot.deleteMany({})
  })

  it('get lot by handle successfully', async () => {
    const handle = 'test-lot'
    const lot = new Lot({ handle: handle })
    await lot.save()
    const foundLot = await lotDb.getLotByHandle(handle)
    expect(foundLot).not.toBeNull()
    expect(foundLot?.handle).toBe(handle)
  })

  it('should return null if the lot does not exist', async () => {
    const foundLot = await lotDb.getLotByHandle('non-existent-handle')
    expect(foundLot).toBeNull()
  })

  it('should not return a lot that is marked as deleted', async () => {
    const handle = 'deleted-lot'
    const lot = new Lot({ handle: handle, isDeleted: true })
    await lot.save()
    const foundLot = await lotDb.getLotByHandle(handle)
    expect(foundLot).toBeNull()
  })

  it('should return a lot with a populated field if requested', async () => {
    const pallet = new InventoryPallet({})
    await pallet.save()
    const handle = 'populated-lot'
    const lot = new Lot({ handle: handle, pallet: pallet._id })
    await lot.save()

    const foundLot = await lotDb.getLotByHandle(handle, { populate: ['pallet'] })
    expect(foundLot).not.toBeNull()
    expect(foundLot?.pallet).not.toBeNull()
    expect(foundLot?.pallet!._id.toString()).toBe(pallet._id.toString())
  })

})

describe('getLotsByHandles', () => {

  afterAll(async () => {
    await Lot.deleteMany({})
  })

  it('get lots by handles successfully', async () => {
    const handle1 = 'handle1'
    const handle2 = 'handle2'
    const handle3 = 'handle3'
    const lot1  = new Lot({ handle: handle1 })
    const lot2 = new Lot({ handle: handle2 })
    const lot3 = new Lot({ handle: handle3 })
    await lot1.save()
    await lot2.save()
    await lot3.save()
    const foundLots = await lotDb.getLotsByHandles([handle1, handle2])
    expect(foundLots).not.toBeNull()
    expect(foundLots.length).toBe(2)
    expect(foundLots.some(lot => lot.handle === handle1)).toBe(true)
    expect(foundLots.some(lot => lot.handle === handle2)).toBe(true)
    expect(foundLots.some(lot => lot.handle === handle3)).toBe(false)
  })

  it('should return null if the lot does not exist', async () => {
    const foundLot = await lotDb.getLotByHandle('non-existent-handle')
    expect(foundLot).toBeNull()
  })

  it('should not return a lot that is marked as deleted', async () => {
    const handle1 = 'deleted-lot'
    const handle2 = 'active-lot'
    const lot1 = new Lot({ handle: handle1, isDeleted: true })
    const lot2 = new Lot({ handle: handle2 })
    await lot1.save()
    await lot2.save()
    const foundLots = await lotDb.getLotsByHandles([handle1, handle2])
    expect(foundLots.some(lot => lot.handle === handle1)).toBe(false)
    expect(foundLots.some(lot => lot.handle === handle2)).toBe(true)
  })

  it('should return lots with a populated field if requested', async () => {
    const pallet = new InventoryPallet({})
    await pallet.save()
    const handleWithPallet = 'populated-lot'
    const lotWithPallet = new Lot({ handle: handleWithPallet, pallet: pallet._id })
    await lotWithPallet.save()
    const handleWithoutPallet = 'lot-without-pallet'
    const lotWithoutPallet = new Lot({ handle: handleWithoutPallet })
    await lotWithoutPallet.save()

    const foundLots = await lotDb.getLotsByHandles([ handleWithPallet, handleWithoutPallet ], { populate: ['pallet'] })
    const foundLotWithPallet = foundLots.find(lot => lot.handle === handleWithPallet)
    const foundLotWithoutPallet = foundLots.find(lot => lot.handle === handleWithoutPallet)
    expect(foundLotWithPallet).not.toBeNull()
    expect(foundLotWithPallet?.pallet).toBeDefined()
    expect(foundLotWithPallet?.pallet!._id.toString()).toBe(pallet._id.toString())
    expect(foundLotWithoutPallet).not.toBeNull()
    expect(foundLotWithoutPallet?.pallet).toBeUndefined()
  })

})

describe( 'createLot', () => {

  afterAll(async () => {
    await Lot.deleteMany({})
  })

  it('creates a lot successfully', async () => {
    const lotData: LotData = {
      handle: 'successful-lot'
    }
    const lot = await lotDb.createLot( lotData )
    expect(lot).not.toBeNull()
    expect(lot.handle).toBe('successful-lot')
  })

  it('throws an error if a lot with the same handle already exists', async () => {
    const lotData: LotData = {
      handle: 'unique-handle'
    }
    await lotDb.createLot( lotData )
    await expect(lotDb.createLot( lotData )).rejects.toThrow(IllegalActionError)
  })

  it('should set isDeleted to false by default', async () => {
    const lotData: LotData = {
      handle: 'new-handle'
    }
    const lot = await lotDb.createLot( lotData )
    expect(lot.isDeleted).toBe(false)
  })

  it('should set status to the first lot status by default', async () => {
    const lotData: LotData = {
      handle: 'another-new-handle'
    }
    const lot = await lotDb.createLot( lotData )
    expect(lot.status).toBe(enums.lotStatuses[0])
  })

  it('should assign a lot number by default if not provided', async () => {

    const lot1 = await lotDb.createLot( { handle: 'lot-without-number-1' } )
    expect(lot1.lotNumber).toBe(await mockCountCommander.getCounter('pallet-lots'))

    const lot2 = await lotDb.createLot( { handle: 'lot-without-number-2' } )
    expect(lot2.lotNumber).toBe(await mockCountCommander.getCounter('pallet-lots'))

    expect(lot2.lotNumber).toBe(lot1.lotNumber!+1)
  })

})

describe('editLot', () => {

  afterAll(async () => {
    await Lot.deleteMany({})
  })

  it('edits a lot successfully', async () => {
    const lotData: LotData = {
      handle: 'edit-lot-success'
    }
    const lot = await lotDb.createLot( lotData )
    const result = await lotDb.editLot( lot._id, { handle: 'edit-lot-success-updated' } )
    expect(result.edits).toHaveLength(1)
    expect(result.edits![0].path).toBe('handle')
    expect(result.edits![0].oldValue).toBe('edit-lot-success')
    expect(result.edits![0].newValue).toBe('edit-lot-success-updated')
    expect(result.lot!.handle).toBe('edit-lot-success-updated')
  })

  it('edits a lot successfully - with a no-op', async () => {
    const lotData: LotData = {
      handle: 'edit-lot-success',
      lotNumber: 123
    }
    const lot = await lotDb.createLot( lotData )
    const result = await lotDb.editLot( lot._id, { handle: 'edit-lot-success-updated', lotNumber: 123 } )
    expect(result.edits).toHaveLength(1)
    expect(result.edits![0].path).toBe('handle')
    expect(result.edits![0].oldValue).toBe('edit-lot-success')
    expect(result.edits![0].newValue).toBe('edit-lot-success-updated')
    expect(result.lot!.handle).toBe('edit-lot-success-updated')
  })

  it('returns an empty object if no changes are made', async () => {
    const lotData: LotData = {
      handle: 'edit-lot-no-op'
    }
    const lot = await lotDb.createLot( lotData )
    const result = await lotDb.editLot( lot._id, { handle: 'edit-lot-no-op' } )
    expect(result).toEqual({})
  })

})

describe('deleteLot', () => {

  afterAll(async () => {
    await Lot.deleteMany({})
  })

  it('deletes a lot successfully', async () => {
    const lotData: LotData = {
      handle: 'delete-lot-success'
    }
    const lot = await lotDb.createLot( lotData )
    const result = await lotDb.deleteLot( lot._id )
    expect(result).toBeInstanceOf(Lot)
    expect(result._id).toEqual(lot._id)
    expect(result.isDeleted).toBe(true)
  })

})

describe('addMedia', () => {

  afterAll(async () => {
    await Lot.deleteMany({})
  })

  it('adds media successfully', async () => {
    const lotData: LotData = {
      handle: 'add-media-success'
    }
    const lot = await lotDb.createLot( lotData )
    const media: LotMediaData = { s3: 's3://bucket/key' }
    const result = await lotDb.addMedia( lot._id, media, 'images' )
    expect(result.lot).toBeInstanceOf(Lot)
    expect(result.lot.images).toHaveLength(1)
    expect(result.media.s3).toBe('s3://bucket/key')
    expect(result.lot.images[0]).toBe(result.media)
  })

})

describe('addMultipleMedia', () => {
  afterAll(async () => {
    await Lot.deleteMany({})
  })

  it('adds multiple media successfully', async () => {
    const lotData: LotData = {
      handle: 'add-multiple-media-success'
    }
    const lot = await lotDb.createLot( lotData )
    const media: LotMediaData[] = [ { s3: 's3://bucket/key1' }, { s3: 's3://bucket/key2' } ]
    const result = await lotDb.addMultipleMedia( lot._id, media, 'images' )
    expect(result).toBeInstanceOf(Lot)
    expect(result.images).toHaveLength(2)
    expect(result.images[0].s3).toBe('s3://bucket/key1')
    expect(result.images[1].s3).toBe('s3://bucket/key2')
  })

})

describe('setPrimaryMedia', () => {
  
  let lot: InstanceType<typeof Lot>

  beforeAll(async () => {
    const lotData: LotData = {
      handle: 'handle'
    }
    lot = await lotDb.createLot( lotData )
    const media: LotMediaData[] = [ { s3: 's3://bucket/key1' }, { s3: 's3://bucket/key2' } ]
    lot = await lotDb.addMultipleMedia( lot._id, media, 'images' )
  })

  afterAll(async () => {
    await Lot.deleteMany({})
  })

  it('sets primary media successfully', async () => {
    const mediaId = lot.images[0]._id
    lot = await lotDb.setPrimaryMedia( lot._id, mediaId, 'images' )
    expect(lot.images[0].primary).toEqual(true)
  })

  it('unsets old primary media successfully', async () => {
    const mediaId = lot.images[1]._id
    lot = await lotDb.setPrimaryMedia( lot._id, mediaId, 'images' )
    expect(lot.images[0].primary).toEqual(false)
    expect(lot.images[1].primary).toEqual(true)
  })

})  

describe('removeMedia', () => {

  afterAll(async () => {
    await Lot.deleteMany({})
  })  

  it('removes media successfully', async () => {
    const lotData: LotData = {
      handle: 'remove-media-success'
    }
    const lot = await lotDb.createLot( lotData )
    const media: LotMediaData[] = [ { s3: 's3://bucket/key1' }, { s3: 's3://bucket/key2' } ]
    const updatedLot = await lotDb.addMultipleMedia( lot._id, media, 'images' )
    const mediaId = updatedLot.images[0]._id
    const result = await lotDb.removeMedia( updatedLot._id, mediaId, 'images' )
    expect(result.images).toHaveLength(1)
    expect(result.images[0].s3).toBe('s3://bucket/key2')
  })
  
})

describe('add3pManifest', () => {

  afterAll(async () => {
    await Lot.deleteMany({})
  })

  it('adds 3p manifest successfully', async () => {
    const lotData: LotData = {
      handle: 'add-3p-manifest-success'
    }
    const lot = await lotDb.createLot( lotData )
    const manifestData = {}
    const result = await lotDb.add3pManifest( lot._id, manifestData )
    expect(result).toBeInstanceOf(Lot)
    expect(result.thirdPartyManifests?.length).toBe(1)
  })

})

describe('generateLotNumber', () => {

  afterAll(async () => {
    await Lot.deleteMany({})
  })

  it('generates lot number successfully', async () => {
    const lotData: LotData = {
      handle: 'generate-lot-number-success'
    }
    const lot = await lotDb.createLot( lotData )
    const result = await lotDb.generateLotNumber( lot._id )
    const counter = await mockCountCommander.getCounter('pallet-lots')
    expect(result.lotNumber).toBe(counter)
  })

})
