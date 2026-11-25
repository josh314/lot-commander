import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { MongoMemoryServer } from 'mongodb-memory-server'
import {
  Connection,
  createConnection,
  Types,
} from 'mongoose'

import { shopifyOrderPickSchema, type ShopifyOrderPickData, type ShopifyOrderPickModel } from './shopify-order-pick'
import { packageSchema, type Package, type PackageData, type PackageModel } from './package'


const basePickItem = () => ({
  lineItemId: 'line-item-id',
  lineItemCount: 1,
  name: 'Item Name',
  sku: 'SKU123',
  productId: 'product-id',
  productTitle: 'Product Title',
  variantId: 'variant-id',
  variantTitle: 'Variant Title',
  isPicked: false,
})

let mongod: MongoMemoryServer
let connection: Connection
let ShopifyOrderPick: ShopifyOrderPickModel
let Package: PackageModel

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  connection = await createConnection(mongod.getUri()).asPromise()
  ShopifyOrderPick = connection.model<ShopifyOrderPickData, ShopifyOrderPickModel>('ShopifyOrderPick', shopifyOrderPickSchema)
  Package = connection.model<PackageData, PackageModel>('Package', packageSchema)
})

afterAll(async () => {
  await connection.close()
  await mongod.stop()
})

describe('delete', () => {
  it('deletes the order pick', async () => {
    const shopifyOrderPick = new ShopifyOrderPick({
      order: new Types.ObjectId(),
      pickItems: [ ]
    })

    await shopifyOrderPick.delete()

    expect(shopifyOrderPick.isDeleted).toBe(true)
    expect(shopifyOrderPick.deletedDate).toBeInstanceOf(Date)
  })
})

describe('undelete', () => {
  it('undeletes the order pick', async () => {
    const shopifyOrderPick = new ShopifyOrderPick({
      order: new Types.ObjectId(),
      pickItems: [ ],
      isDeleted: true,
      deletedDate: new Date()
    })

    await shopifyOrderPick.undelete()

    expect(shopifyOrderPick.isDeleted).toBe(false)
    expect(shopifyOrderPick.deletedDate).toBeUndefined()
  })
})

describe('finish', () => {
  it('marks the order pick as finished and sets the finished date if all items are picked', async () => {
    const shopifyOrderPick = new ShopifyOrderPick({
      order: new Types.ObjectId(),
      pickItems: [ { ...basePickItem(), isPicked: true, pickedDate: new Date() }, { ...basePickItem(), isPicked: true, pickedDate: new Date() } ]
    })

    await shopifyOrderPick.finish()

    expect(shopifyOrderPick.isFinished).toBe(true)
    expect(shopifyOrderPick.finishedDate).toBeInstanceOf(Date)
  })

  it('no-op if not all items are picked', async () => {
    const shopifyOrderPick = new ShopifyOrderPick({
      order: new Types.ObjectId(),
      pickItems: [ basePickItem(), { ...basePickItem(), isPicked: true, pickedDate: new Date() } ]
    })

    await shopifyOrderPick.finish()

    expect(shopifyOrderPick.isFinished).toBe(false)
    expect(shopifyOrderPick.finishedDate).toBeUndefined()
  })
})

describe('unfinish', () => {
  it('marks all pick items as not picked and clears picked dates', async () => {
    const shopifyOrderPick = new ShopifyOrderPick({
      order: new Types.ObjectId(),
      pickItems: [  ],
      isFinished: true,
      finishedDate: new Date()
    })

    await shopifyOrderPick.unfinish()
    expect(shopifyOrderPick.isFinished).toBe(false)
    expect(shopifyOrderPick.finishedDate).toBeUndefined()
  })
})

describe('reset', () => {
  it('resets all pick items to not picked and clears picked dates', async () => {
    const shopifyOrderPick = new ShopifyOrderPick({
      order: new Types.ObjectId(),
      pickItems: [ { ...basePickItem(), isPicked: true, pickedDate: new Date() }, { ...basePickItem(), isPicked: true, pickedDate: new Date() } ]
    })

    await shopifyOrderPick.reset()

    shopifyOrderPick.pickItems.forEach(item => {
      expect(item.isPicked).toBe(false)
      expect(item.pickedDate).toBeUndefined()
    })
  })

  it('resets all pick items to not picked and clears picked dates -- populated package', async () => {
    const shopifyOrderPick = new ShopifyOrderPick({
      order: new Types.ObjectId(),
      pickItems: [ basePickItem() ]
    })

    const pickItemId = shopifyOrderPick.pickItems[0]._id

    const pkg = new Package({})
    await pkg.save()

    shopifyOrderPick.pickItem(pickItemId, pkg._id)

    // Populate the package on the pick item
    await shopifyOrderPick.populate({
      path: 'pickItems.pkg'
    })

    await shopifyOrderPick.reset()

    expect(shopifyOrderPick.pickItems[0]).not.toBeNull()
    expect(shopifyOrderPick.pickItems[0]?.isPicked).toBe(false)
    expect(shopifyOrderPick.pickItems[0]?.pickedDate).toBeUndefined()

    // now check pkg has been unfulfilled
    expect(pkg.isFulfilled).toBe(false)
    expect(pkg.fulfilledDate).toBeUndefined()
  })

  it('Pre-populates and then resets all pick items to not picked and clears picked dates', async () => {
    const shopifyOrderPick = new ShopifyOrderPick({
      order: new Types.ObjectId(),
      pickItems: [ basePickItem() ]
    })

    const pickItemId = shopifyOrderPick.pickItems[0]._id

    const pkg = new Package({})
    await pkg.save()

    shopifyOrderPick.pickItem(pickItemId, pkg._id)

    await shopifyOrderPick.reset()

    expect(shopifyOrderPick.pickItems[0]).not.toBeNull()
    expect(shopifyOrderPick.pickItems[0]?.isPicked).toBe(false)
    expect(shopifyOrderPick.pickItems[0]?.pickedDate).toBeUndefined()

    // now check pkg has been unfulfilled
    expect(pkg.isFulfilled).toBe(false)
    expect(pkg.fulfilledDate).toBeUndefined()
  })

})

describe('allItemsPicked', () => {
  it('returns false when not all items are picked', () => {
    const shopifyOrderPick = new ShopifyOrderPick({
      order: new Types.ObjectId(),
      pickItems: [ basePickItem(), basePickItem()]
    })

    expect(shopifyOrderPick.allItemsPicked()).toBe(false)
  })
  it('returns true when all items are picked', () => {
    const shopifyOrderPick = new ShopifyOrderPick({
      order: new Types.ObjectId(),
      pickItems: [ { ...basePickItem(), isPicked: true }, { ...basePickItem(), isPicked: true } ]
    })

    expect(shopifyOrderPick.allItemsPicked()).toBe(true)
  })
})

describe('pickItem', () => {

  it('item is marked picked and has a picked date', () => {
    const shopifyOrderPick = new ShopifyOrderPick({
      order: new Types.ObjectId(),
      pickItems: [ basePickItem(), basePickItem() ]
    })

    const pickItemId = shopifyOrderPick.pickItems[0]._id
    const pickedItem = shopifyOrderPick.pickItem(pickItemId)

    expect(pickedItem).not.toBeNull()
    expect(pickedItem?.isPicked).toBe(true)
    expect(pickedItem?.pickedDate).toBeInstanceOf(Date)
  })

  it('sets pickItem package ID', () => {
    const shopifyOrderPick = new ShopifyOrderPick({
      order: new Types.ObjectId(),
      pickItems: [ basePickItem(), basePickItem() ]
    })

    const pickItemId = shopifyOrderPick.pickItems[0]._id
    const pickedItem = shopifyOrderPick.pickItem(pickItemId, new Types.ObjectId())

    expect(pickedItem?.pkg).toBeInstanceOf(Types.ObjectId)
  })

  it('extracts package ID from a Package and sets pickItem package ID', () => {
    const shopifyOrderPick = new ShopifyOrderPick({
      order: new Types.ObjectId(),
      pickItems: [ basePickItem(), basePickItem() ]
    })

    const pkg = new Package({})

    const pickItemId = shopifyOrderPick.pickItems[0]._id
    const pickedItem = shopifyOrderPick.pickItem(pickItemId, pkg)

    expect(pickedItem?.pkg).toEqual(pkg._id)

  })

  it('no-op and returns null if the item ID does not exist', () => {
    const shopifyOrderPick = new ShopifyOrderPick({
      order: new Types.ObjectId(),
      pickItems: [ basePickItem(), basePickItem() ]
    })

    const pickItemId = new Types.ObjectId() // Non-existent ID
    const pickedItem = shopifyOrderPick.pickItem(pickItemId)

    expect(pickedItem).toBeNull()
  })

})

describe('unpickItem', () => {

  it('marks an item as not picked and clears the picked date if the item has a populated package', async () => {
    const shopifyOrderPick = new ShopifyOrderPick({
      order: new Types.ObjectId(),
      pickItems: [ basePickItem() ]
    })

    const pickItemId = shopifyOrderPick.pickItems[0]._id

    const pkg = new Package({})
    await pkg.save()

    shopifyOrderPick.pickItem(pickItemId, pkg._id)

    // Populate the package on the pick item
    await shopifyOrderPick.populate({
      path: 'pickItems.pkg'
    })

    const unpickedItem = await shopifyOrderPick.unpickItem(pickItemId)

    expect(unpickedItem).not.toBeNull()
    expect(unpickedItem?.isPicked).toBe(false)
    expect(unpickedItem?.pickedDate).toBeUndefined()

    // now check pkg has been unfulfilled
    expect(pkg.isFulfilled).toBe(false)
    expect(pkg.fulfilledDate).toBeUndefined()
  })

  it('Pre-populates package and marks an item as not picked and clears the picked date', async () => {
    const shopifyOrderPick = new ShopifyOrderPick({
      order: new Types.ObjectId(),
      pickItems: [ basePickItem() ]
    })

    const pickItemId = shopifyOrderPick.pickItems[0]._id

    const pkg = new Package({})
    await pkg.save()

    shopifyOrderPick.pickItem(pickItemId, pkg._id)

    const unpickedItem = await shopifyOrderPick.unpickItem(pickItemId)

    expect(unpickedItem).not.toBeNull()
    expect(unpickedItem?.isPicked).toBe(false)
    expect(unpickedItem?.pickedDate).toBeUndefined()

    // now check pkg has been unfulfilled
    expect(pkg.isFulfilled).toBe(false)
    expect(pkg.fulfilledDate).toBeUndefined()
  })

})