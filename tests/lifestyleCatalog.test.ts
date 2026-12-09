import { describe, expect, it } from 'vitest'
import { CLOTHING_ITEMS, GROCERY_ITEMS, FLIGHT_DESTINATIONS, FLIGHT_PRICES, flightItemCode, flightPrice, HOME_COLOR_ITEMS, HOME_DECOR_ITEMS } from '../src/game/lifestyleCatalog'

describe('ABJ lifestyle catalog', () => {
  it('lists nonzero ABJ-token prices for starter-home decor and clothing', () => {
    expect(HOME_DECOR_ITEMS.length).toBeGreaterThanOrEqual(4)
    expect(CLOTHING_ITEMS.length).toBeGreaterThanOrEqual(4)
    for (const item of [...HOME_DECOR_ITEMS, ...CLOTHING_ITEMS]) {
      expect(item.price).toBeGreaterThan(0)
      expect(item.code).toMatch(/^[a-z0-9_]+$/)
    }
  })

  it('offers groceries for home cooking and a PS3/GTA V home setup', () => {
    expect(GROCERY_ITEMS.map(item => item.code)).toEqual(['grocery_rice','grocery_tomato','grocery_pepper','grocery_chicken'])
    expect(GROCERY_ITEMS.every(item => item.price > 0 && item.category === 'grocery')).toBe(true)
    expect(HOME_DECOR_ITEMS.some(item => item.code === 'home_ps3_gta_v')).toBe(true)
  })

  it('offers an included default finish and purchasable house-color options', () => {
    expect(HOME_COLOR_ITEMS[0]?.code).toBe('home_color_sand')
    expect(HOME_COLOR_ITEMS[0]?.price).toBe(0)
    expect(HOME_COLOR_ITEMS.slice(1).length).toBeGreaterThanOrEqual(3)
    for (const item of HOME_COLOR_ITEMS) {
      expect(item.category).toBe('home_color')
      expect(item.code).toMatch(/^home_color_[a-z]+$/)
      expect(item.color).toMatch(/^#[0-9a-f]{6}$/i)
      expect(item.price).toBeGreaterThanOrEqual(0)
    }
  })

  it('offers Regular, VIP, and VVIP tickets with server-catalog code names for each route', () => {
    expect(FLIGHT_DESTINATIONS.length).toBeGreaterThanOrEqual(3)
    for (const destination of FLIGHT_DESTINATIONS) {
      const prices = FLIGHT_PRICES[destination.code]
      expect(prices.Regular).toBeGreaterThan(0)
      expect(prices.VIP).toBeGreaterThan(prices.Regular)
      expect(prices.VVIP).toBeGreaterThan(prices.VIP)
      expect(flightItemCode(destination.code, 'Regular')).toBe(`flight_${destination.code}_regular`)
    }
    expect(flightPrice('not-a-route', 'VIP')).toBeUndefined()
  })
})
