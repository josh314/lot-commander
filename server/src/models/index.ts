import type { Connection } from 'mongoose'

import { appSettingSchema, type AppSettingData, type AppSettingModel } from './app-setting'
import { lotSchema, type LotData, type LotModel } from './lot'
import { counterSchema, type CounterData,type CounterModel } from './counter'
import { announcementSchema, type AnnouncementData, type AnnouncementModel } from './announcement'
import { packageSchema, type PackageData, type PackageModel } from './package'
import { bundleSchema, type BundleData, type BundleModel } from './bundle'
import { productSchema, type ProductData, type ProductModel } from './product'
import { fallbackProductSchema, type FallbackProductData, type FallbackProductModel } from './fallback-product'
import { manifestSchema, type ManifestData, type ManifestModel } from './manifest'
import { inventoryPalletSchema, type InventoryPalletData, type InventoryPalletModel } from './inventory-pallet'
import { shopifyOrderPickSchema, type ShopifyOrderPickData, type ShopifyOrderPickModel } from './shopify-order-pick'
import { incomingShipmentSchema, type IncomingShipmentData, type IncomingShipmentModel } from './incoming-shipment'
import { shopifyOrderSchema, type ShopifyOrderData, type ShopifyOrderModel } from './shopify-order'

export type {
  AppSettingModel,
  LotModel,
  CounterModel,
  AnnouncementModel,
  PackageModel,
  BundleModel,
  ProductModel,
  FallbackProductModel,
  ManifestModel,
  InventoryPalletModel,
  ShopifyOrderPickModel,
  IncomingShipmentModel,
  ShopifyOrderModel
}

export class ModelCommander {

  private conn: Connection
  private AppSetting: AppSettingModel
  private Lot: LotModel
  private Counter: CounterModel
  private Announcement: AnnouncementModel
  private Package: PackageModel
  private Bundle: BundleModel
  private InternalProductData: ProductModel
  private FallbackProductData: FallbackProductModel
  private Manifest: ManifestModel
  private InventoryPallet: InventoryPalletModel
  private ShopifyOrderPick: ShopifyOrderPickModel
  private IncomingShipment: IncomingShipmentModel
  private ShopifyOrder: ShopifyOrderModel

  constructor( mongooseConnection: Connection ) {
    this.conn = mongooseConnection

    // initialize models
    this.AppSetting = mongooseConnection.model<AppSettingData, AppSettingModel>( 'AppSetting', appSettingSchema )
    this.Announcement = mongooseConnection.model<AnnouncementData, AnnouncementModel>( 'Announcement', announcementSchema )
    this.Counter = mongooseConnection.model<CounterData, CounterModel>( 'Counter', counterSchema )
    this.Lot = mongooseConnection.model<LotData, LotModel>( 'Lot', lotSchema )
    this.Package = mongooseConnection.model<PackageData, PackageModel>( 'Package', packageSchema )
    this.Bundle = mongooseConnection.model<BundleData, BundleModel>( 'Bundle', bundleSchema )
    this.InternalProductData = mongooseConnection.model<ProductData, ProductModel>( 'InternalProductData', productSchema, "internal-product-data" )
    this.FallbackProductData = mongooseConnection.model<FallbackProductData, FallbackProductModel>( 'FallbackProductData', fallbackProductSchema )
    this.Manifest = mongooseConnection.model<ManifestData, ManifestModel>( 'Manifest', manifestSchema )
    this.InventoryPallet = mongooseConnection.model<InventoryPalletData, InventoryPalletModel>( 'InventoryPallet', inventoryPalletSchema )
    this.ShopifyOrderPick = mongooseConnection.model<ShopifyOrderPickData, ShopifyOrderPickModel>( 'ShopifyOrderPick', shopifyOrderPickSchema )
    this.IncomingShipment = mongooseConnection.model<IncomingShipmentData, IncomingShipmentModel>( 'IncomingShipment', incomingShipmentSchema )
    this.ShopifyOrder = mongooseConnection.model<ShopifyOrderData, ShopifyOrderModel>( 'ShopifyOrder', shopifyOrderSchema )

  }

}

module.exports = ModelCommander
