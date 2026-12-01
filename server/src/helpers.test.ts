import { describe, it, expect, vi } from 'vitest'

import {
  populationPathsFromQuery,
  appendPopulationQueries,
} from './helpers'

describe('populationPathsFromQuery', () => {
  it('should return the correct population paths - simple case', () => {

    const qps = {
      populate_shipment: "1"
    }
    const result = populationPathsFromQuery(qps)
    expect(result).toEqual(['shipment'])

  })

  it('should return the correct population paths - snake case', () => {
    const qps = {
      "populate_pallets_received": "1"
    }
    const result = populationPathsFromQuery(qps)
    expect(result).toEqual(['palletsReceived'])
  })

  it('should return the correct population paths - nested case', () => {
    const qps = {
      "populate_pallets_received.lot": "1"
    }
    const result = populationPathsFromQuery(qps)
    expect(result).toEqual(['palletsReceived.lot'])
  })

})

describe('appendPopulationQueries', () => {

  it('should append population queries correctly - simple case', () => {

    const mockQuery = {
      populate: vi.fn().mockReturnThis()
    }
    const populationPaths = ['shipment']
    /* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument */
    appendPopulationQueries(mockQuery as any, populationPaths)
    /* eslint-enable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument */
    expect(mockQuery.populate).toHaveBeenCalledWith([
      { path: 'shipment' }
    ])
  })

  it('should append population queries correctly - nested with parent path', () => {

    const mockQuery = {
      populate: vi.fn().mockReturnThis()
    }
    const populationPaths = ['shipment', 'shipment.palletsReceived']
    /* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument */
    appendPopulationQueries(mockQuery as any, populationPaths)
    /* eslint-enable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument */
    expect(mockQuery.populate).toHaveBeenCalledWith([
      { path: 'shipment', populate: { path: 'palletsReceived' } }
    ])
  })

  it('should append population queries correctly - nested with no parent path', () => {

    const mockQuery = {
      populate: vi.fn().mockReturnThis()
    }
    const populationPaths = ['shipment.palletsReceived']
    /* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument */
    appendPopulationQueries(mockQuery as any, populationPaths)
    /* eslint-enable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument */
    expect(mockQuery.populate).toHaveBeenCalledWith([
      { path: 'shipment', populate: { path: 'palletsReceived' } }
    ])
  })

  it('should append population queries correctly - multiple paths', () => {

    const mockQuery = {
      populate: vi.fn().mockReturnThis()
    }
    const populationPaths = ['shipment', 'shipment.palletsReceived', 'lot' ]
    /* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument */
    appendPopulationQueries(mockQuery as any, populationPaths)
    /* eslint-enable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument */
    expect(mockQuery.populate).toHaveBeenCalledWith([
      { path: 'shipment', populate: { path: 'palletsReceived' } },
      { path: 'lot' }
    ])
  })

})