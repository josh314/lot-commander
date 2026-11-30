import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { MongoMemoryServer } from 'mongodb-memory-server'
import {
  Connection,
  createConnection,
  Types,
} from 'mongoose'

import { shopifyOrderSchema, type ShopifyOrderData, type ShopifyOrderModel, statusesToBeFulfilled } from './shopify-order'

let mongod: MongoMemoryServer
let connection: Connection
let ShopifyOrder: ShopifyOrderModel

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  connection = await createConnection(mongod.getUri()).asPromise()
  ShopifyOrder = connection.model<ShopifyOrderData, ShopifyOrderModel>('ShopifyOrder', shopifyOrderSchema)
})

afterAll(async () => {
  await connection.close()
  await mongod.stop()
})

const baseLineItem = () => ({
  id: 'line-item-1',
  name: 'Test Line Item',
  quantity: 1,
  unfulfilledQuantity: 1,
  product: {
    id: 'product-1',
    title: 'Test Product',
    tags: ['tag1', 'tag2']
  },
  variant: {
    id: 'variant-1',
    title: 'Test Variant'
  },
  itemPrice: 100,
})

describe('removeOrderPick', () => {
  it('should remove an order pick from the Shopify order', async () => {
    
    const order = new ShopifyOrder({
      id: '123',
      name: 'Test Order',
      createdAt: new Date(),
      displayFulfillmentStatus: 'OPEN',
      closed: false,
      lineItems: [],
      orderPick: new Types.ObjectId()
    })
    await order.save()

    await order.removeOrderPick()

    // Fetch the updated order from the database
    const updatedOrder = await ShopifyOrder.findById(order._id)

    // Assert that the order pick has been removed
    expect(updatedOrder!.orderPick).toBeUndefined()

  })
})

describe('virtual toBeFulfilled', () => {

  for( const status of statusesToBeFulfilled ) {

    it(`should return true if the order has status '${status}'`, () => {

      const order = new ShopifyOrder({
        id: '123',
        name: 'Test Order',
        createdAt: new Date(),
        displayFulfillmentStatus: status,
        closed: false,
        lineItems: [baseLineItem()],
        orderPick: new Types.ObjectId()
      })

      expect(order.toBeFulfilled).toBe(true)
    })
  }

  it('should return false if the order has been closed', () => {

    const order = new ShopifyOrder({
      id: '123',
      name: 'Test Order',
      createdAt: new Date(),
      displayFulfillmentStatus: 'OPEN',
      closed: true,
      lineItems: [],
      orderPick: new Types.ObjectId()
    })

    expect(order.toBeFulfilled).toBe(false)
  })

  it('should return false if the order has been cancelled', () => {

    const order = new ShopifyOrder({
      id: '123',
      name: 'Test Order',
      createdAt: new Date(),
      displayFulfillmentStatus: 'OPEN',
      closed: false,
      cancelledAt: new Date(),
      lineItems: [],
      orderPick: new Types.ObjectId()
    })

    expect(order.toBeFulfilled).toBe(false)
  })
})  

describe('LineItem.hasTag', () => {
  it('should return true if the line item has the specified tag', () => {

    const order = new ShopifyOrder({
      id: '123',
      name: 'Test Order',
      createdAt: new Date(),
      displayFulfillmentStatus: 'OPEN',
      closed: false,
      lineItems: [baseLineItem()],
      orderPick: new Types.ObjectId()
    })
    // Also test the method on the order's line item
    const orderLineItem = order.lineItems[0]
    expect(orderLineItem.hasTag('tag1')).toBe(true)
    expect(orderLineItem.hasTag('tag3')).toBe(false)
  })
})

describe('LineItem.getVendor', () => {
  it('should return the vendor of the line item', () => {

    const order = new ShopifyOrder({
      id: '123',
      name: 'Test Order',
      createdAt: new Date(),
      displayFulfillmentStatus: 'OPEN',
      closed: false,
      lineItems: [ { ...baseLineItem(), product: { ...baseLineItem().product, vendor: 'Test Vendor' } } ],
      orderPick: new Types.ObjectId()
    })
    // Also test the method on the order's line item
    const orderLineItem = order.lineItems[0]
    expect(orderLineItem.getVendor()).toBe('Test Vendor')
  })

  it('should return null if the line item has no vendor', () => {

    const order = new ShopifyOrder({
      id: '123',
      name: 'Test Order',
      createdAt: new Date(),
      displayFulfillmentStatus: 'OPEN',
      closed: false,
      lineItems: [baseLineItem()],
      orderPick: new Types.ObjectId()
    })
    // Also test the method on the order's line item
    const orderLineItem = order.lineItems[0]
    expect(orderLineItem.getVendor()).toBeNull()
  })
})