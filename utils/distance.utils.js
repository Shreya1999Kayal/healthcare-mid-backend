const { AMBULANCE_AVG_SPEED_KMPH, ROAD_DISTANCE_FACTOR } = require("./constants.utils.js")

// CHANGED: new file - distance and ETA without any paid map API

const EARTH_RADIUS_KM = 6371

const toRadians = (degree) => (degree * Math.PI) / 180

// Haversine formula: straight-line distance between two map points (km)
const getDistanceKm = (lat1, lng1, lat2, lng2) => {
  const dLat = toRadians(lat2 - lat1)
  const dLng = toRadians(lng2 - lng1)

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2)

  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// Road km ≈ straight km x 1.3, then time = km / speed (at least 1 minute)
const getEtaMinutes = (straightKm) => {
  const roadKm = straightKm * ROAD_DISTANCE_FACTOR
  return Math.max(1, Math.ceil((roadKm / AMBULANCE_AVG_SPEED_KMPH) * 60))
}

module.exports = { getDistanceKm, getEtaMinutes }
