const Joi = require("joi")
const { FAVORITE_TYPES } = require("../../utils/constants.utils.js")

// CHANGED: new file, patient saves a doctor / hospital
const addFavoriteSchema = Joi.object({
  favoriteType: Joi.string().valid(...Object.values(FAVORITE_TYPES)).required().messages({
    "any.only": "Type must be doctor or hospital",
    "string.empty": "Type is required",
    "any.required": "Type is required",
  }),
  itemId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required().messages({
    "string.empty": "Item is required",
    "string.pattern.base": "Item is not valid",
    "any.required": "Item is required",
  }),
})

module.exports = { addFavoriteSchema }
