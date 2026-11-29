import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { MongoMemoryServer } from 'mongodb-memory-server'
import {
  Types,
  Connection,
  createConnection,
} from 'mongoose'

import { DEFAULT_PRICE_VALUE_PCT } from '../constants'
import { incomingShipmentSchema, type IncomingShipmentData, type IncomingShipmentModel} from './incoming-shipment'


let mongod: MongoMemoryServer
let connection: Connection
let IncomingShipment: IncomingShipmentModel

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  connection = await createConnection(mongod.getUri()).asPromise()
  IncomingShipment = connection.model<IncomingShipmentData, IncomingShipmentModel>('IncomingShipment', incomingShipmentSchema)
})

afterAll(async () => {
  await connection.close()
  await mongod.stop()
})


describe('pre-save hook', () => {

  it('sets default values', async () => {
    const shipment = new IncomingShipment({})
    await shipment.save()
    expect(shipment.priceValuePercentage).toBe(DEFAULT_PRICE_VALUE_PCT)
  })

  it('unset falsey values', async () => {
    const shipment = new IncomingShipment({
      totalUnits: 0,
      palletsExpected: [{ units: 0 }]
    })
    await shipment.save()
    expect(shipment.totalUnits).toBeUndefined()
    expect(shipment.palletsExpected[0].units).toBeUndefined()
  })

  it('set palletsExpected values from shipment-level values', async () => {
    const shipment = new IncomingShipment({
      totalUnits: 100,
      category: 'cosmetics',
      condition: 'shelf-pull',
      palletsExpected: [{ units: 10, category: 'personal care', condition: 'salvage' }]
    })
    await shipment.save()
    expect(shipment.palletsExpected[0].category).toBe('cosmetics')
    expect(shipment.palletsExpected[0].condition).toBe('shelf-pull')
    expect(shipment.palletsExpected[0].units).toBeUndefined()
  })

})

describe( 'edit', () => {

  it('sets palletsExpected priceValuePercentage from shipment-level priceValuePercentage', async () => {

    const palletExpected = {
      units: 10,
      priceValuePercentage: 5
    }

    const shipment = new IncomingShipment({
      palletsExpected: [palletExpected],
    })

    await shipment.edit({ priceValuePercentage: 10 })
    expect(shipment.palletsExpected[0].priceValuePercentage).toBe(10)
  })

})

describe( 'getPalletExpectedById', () => {

  it('returns the pallet expected by its ID', () => {

    const palletExpected = {
      units: 10,
      priceValuePercentage: 5
    }

    const shipment = new IncomingShipment({
      palletsExpected: [palletExpected],
    })

    const palletId = shipment.palletsExpected[0]._id
    const foundPallet = shipment.getPalletExpectedById(palletId)
    expect(foundPallet).not.toBeNull()
    expect(foundPallet!._id).toEqual(palletId)
  })

})

describe( 'getPalletExpectedByHandle', () => {

  it('returns the PalletExpected by its handle', () => {

    const shipment = new IncomingShipment({
      palletsExpected: [
        { handle: 'pallet-1' },
        { handle: 'pallet-2' },
        { handle: 'pallet-3' }
      ]
    })

    const foundPallet = shipment.getPalletExpectedByHandle('pallet-2')
    expect(foundPallet).not.toBeNull()
    expect(foundPallet!._id).toEqual(shipment.palletsExpected[1]._id)
  })

})

describe('addPalletExpected', () => {

  it('adds a new PalletExpected to the shipment', async () => {

    const shipment = new IncomingShipment({
      palletsExpected: [ { handle: 'pallet-1' } ]
    })

    const newPallet = { handle: 'pallet-2' }
    await shipment.addPalletExpected(newPallet)
    expect(shipment.palletsExpected.length).toBe(2)
    expect(shipment.palletsExpected[0].handle).toBe('pallet-1')
    expect(shipment.palletsExpected[1].handle).toBe('pallet-2')
  })

})

describe('removePalletExpected', () => {

  it('removes a PalletExpected from the shipment', async () => {

    const shipment = new IncomingShipment({
      palletsExpected: [ { handle: 'pallet-1' }, { handle: 'pallet-2' }, { handle: 'pallet-3' } ]
    })
    const palletId = shipment.palletsExpected[1]._id
    await shipment.removePalletExpected(palletId)
    expect(shipment.palletsExpected.length).toBe(2)
    expect(shipment.palletsExpected[0].handle).toBe('pallet-1')
    expect(shipment.palletsExpected[1].handle).toBe('pallet-3')

  })

})

describe('editPalletExpected', () => {

  it('edits a PalletExpected in the shipment (and leaves other fields unchanged)', async () => {

    const shipment = new IncomingShipment({
      palletsExpected: [ { handle: 'pallet-1', units: 10 }, { handle: 'pallet-2', units: 15 } ]
    })
    const palletId = shipment.palletsExpected[1]._id
    await shipment.editPalletExpected(palletId, { units: 20 })
    expect(shipment.palletsExpected[1].units).toBe(20)
    expect(shipment.palletsExpected[1].handle).toBe('pallet-2')

  })

})

describe('receive', () => {

  it('mark the shipment as received', async () => {

    const shipment = new IncomingShipment({})

    await shipment.receive()
    expect(shipment.isReceived).toBe(true)
    expect(shipment.arrivalDate).toBeInstanceOf(Date)

  })

})

describe('unreceive', () => {

  it('unmark the shipment as received', async () => {

    const shipment = new IncomingShipment({
      isReceived: true,
      arrivalDate: new Date(),
      palletsReceived: [ new Types.ObjectId(), new Types.ObjectId() ]
    })

    await shipment.unreceive()
    expect(shipment.isReceived).toBe(false)
    expect(shipment.arrivalDate).toBeUndefined()
    expect(shipment.palletsReceived.length).toBe(0)

  })

})

describe('addPalletReceived/receivePallet (two method names for the same logic)', () => {

  for( const fn of ['addPalletReceived', 'receivePallet'] as const ) {

    it(`adds a new PalletReceived to the shipment using ${fn}`, async () => {

      const shipment = new IncomingShipment({
        palletsReceived: [ new Types.ObjectId() ]
      })

      const newPalletId = new Types.ObjectId()
      await shipment[fn](newPalletId)
      expect(shipment.palletsReceived.length).toBe(2)
      expect(shipment.palletsReceived[0]).toBeInstanceOf(Types.ObjectId)
      expect(shipment.palletsReceived[1]).toBeInstanceOf(Types.ObjectId)

    })

    it(`duplicate PalletReceived to the shipment is ignored using ${fn}`, async () => {

      const shipment = new IncomingShipment({
        palletsReceived: [ new Types.ObjectId() ]
      })

      const newPalletId = new Types.ObjectId()
      await shipment[fn](newPalletId)
      await shipment[fn](newPalletId)
      expect(shipment.palletsReceived.length).toBe(2)

    })

  }

})

describe('removePalletReceived', () => {

  it('removes a PalletReceived from the shipment', async () => {

    const palletId = new Types.ObjectId()
    const shipment = new IncomingShipment({
      palletsReceived: [ palletId, new Types.ObjectId() ]
    })

    await shipment.removePalletReceived(palletId)
    expect(shipment.palletsReceived.length).toBe(1)

  })

})

describe('addPalletConsolidated', () => {

  it('adds a new PalletConsolidated to the shipment', async () => {

    const shipment = new IncomingShipment({
      palletsConsolidated: [ new Types.ObjectId() ]
    })

    const newPalletId = new Types.ObjectId()
    await shipment.addPalletConsolidated(newPalletId)
    expect(shipment.palletsConsolidated.length).toBe(2)

  })

})

describe('removePalletConsolidated', () => {

  it('removes a PalletConsolidated from the shipment', async () => {

    const palletId = new Types.ObjectId()
    const shipment = new IncomingShipment({
      palletsConsolidated: [ palletId, new Types.ObjectId() ]
    })

    await shipment.removePalletConsolidated(palletId)
    expect(shipment.palletsConsolidated.length).toBe(1)

  })

})

describe('addPackage', () => {

  it('adds a new Package to the shipment', async () => {

    const shipment = new IncomingShipment({
      packages: [ new Types.ObjectId() ]
    })

    const newPackageId = new Types.ObjectId()
    await shipment.addPackage(newPackageId)
    expect(shipment.packages.length).toBe(2)

  })

})

describe('removePackage', () => {

  it('removes a Package from the shipment', async () => {

    const packageId = new Types.ObjectId()
    const shipment = new IncomingShipment({
      packages: [ packageId, new Types.ObjectId() ]
    })

    await shipment.removePackage(packageId)
    expect(shipment.packages.length).toBe(1)

  })

})

describe('close', () => {

  it('mark the shipment as closed', async () => {

    const shipment = new IncomingShipment({})

    await shipment.close()
    expect(shipment.isClosed).toBe(true)
    expect(shipment.closedDate).toBeInstanceOf(Date)

  })

})

describe('reopen', () => {

  it('reopens a closed shipment', async () => {

    const shipment = new IncomingShipment({
      isClosed: true,
      closedDate: new Date()
    })

    await shipment.reopen()
    expect(shipment.isClosed).toBe(false)
    expect(shipment.closedDate).toBeUndefined()

  })

})

describe('delete', () => {

  it('mark the shipment as deleted', async () => {

    const shipment = new IncomingShipment({})

    await shipment.delete()
    expect(shipment.isDeleted).toBe(true)
    expect(shipment.deletedDate).toBeInstanceOf(Date)

  })

})

describe('undelete', () => {

  it('undeletes a deleted shipment', async () => {

    const shipment = new IncomingShipment({
      isDeleted: true,
      deletedDate: new Date()
    })

    await shipment.undelete()
    expect(shipment.isDeleted).toBe(false)
    expect(shipment.deletedDate).toBeUndefined()

  })

})

describe('getCategory', () => {

  it('returns the category of the shipment', () => {

    const shipment = new IncomingShipment({
      category: 'cosmetics'
    })

    expect(shipment.getCategory()).toBe('cosmetics')

  })

  it('returns category from palletsExpected if shipment category is not set, if all categories match', () => {

    const shipment = new IncomingShipment({
      palletsExpected: [
        { category: 'cosmetics' },
        { category: 'cosmetics' }
      ]
    })

    expect(shipment.getCategory()).toBe('cosmetics')

  })

  it('returns undefined from palletsExpected if shipment category is not set and categories do not match', () => {

    const shipment = new IncomingShipment({
      palletsExpected: [
        { category: 'cosmetics' },
        { category: 'personal care' }
      ]
    })

    expect(shipment.getCategory()).toBeUndefined()

  })

})

describe('cost virtual', () => {

  it('calculates the total cost of the shipment', () => {

    const shipment = new IncomingShipment({
      palletsExpected: [
        { cost: 50 },
        { cost: 75 }
      ]
    })

    expect(shipment.cost).toBe(125) // 100 + 50 + 75

  })

})