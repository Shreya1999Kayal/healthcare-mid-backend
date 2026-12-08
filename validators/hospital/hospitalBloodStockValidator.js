const Joi = require("joi")
const { BLOOD_GROUPS, BLOOD_STOCK_ACTIONS } = require("../../utils/constants.utils.js")

// CHANGED: body for the + / - buttons
const bloodStockUpdateSchema = Joi.object({
  bloodGroup: Joi.string()
    .valid(...BLOOD_GROUPS)
    .required()
    .messages({
      "any.only": "Pick a valid blood group",
      "any.required": "Blood group is required",
    }),
  action: Joi.string()
    .valid(...Object.values(BLOOD_STOCK_ACTIONS))
    .required()
    .messages({
      "any.only": "Action must be increase or decrease",
      "any.required": "Action is required",
    }),
})

module.exports = { bloodStockUpdateSchema }
