import axios from 'axios'
import {
  ADD_TO_CART,
  REMOVE_ITEM_CART,
  UPDATE_ITEM_CART,
  UPDATE_CART_ITEM_SIZE,
  SELECT_CART_ITEM,
  SELECT_ALL_CART_ITEMS,
  SAVE_SHIPPING_INFO,
  CLEAR_SHIPPING_INFO,
  CLEAR_CART,
  CLEAR_SELECTED_ITEMS,
} from '../constants/cartConstants'

const api = import.meta.env.VITE_API

const getErrorMessage = (error) =>
  error?.response?.data?.message || error?.message || 'Something went wrong'

// Generate a stable cartItemId for a product entry.
// Motorcycles: unique per addition (timestamp-based), parts: productId
const makeCartItemId = (productId, isVehicle, size = null) => {
  if (isVehicle) return `${productId}-${Date.now()}`
  return size ? `${productId}-${size}` : productId
}

// Add a product to the cart (fetches fresh data from backend & enforces stock limit)
export const addToCart = (productId, quantity = 1, selectedSize = null) => async (dispatch, getState) => {
  try {
    const { data } = await axios.get(`${api}/product/${productId}`, {
      withCredentials: true,
    })
    const p = data.product
    if (!p) return { success: false, message: 'Product not found' }

    if (p.isArchived) {
      return {
        success: false,
        message: `"${p.name}" is currently unavailable.`,
      }
    }

    const size = p.hasSizes && selectedSize ? String(selectedSize).trim().toUpperCase() : null
    if (p.hasSizes && !size) {
      return {
        success: false,
        message: `Please select a size for "${p.name}".`,
      }
    }

    const sizeEntry = p.hasSizes ? (p.sizes || []).find((s) => s.size === size) : null
    const availableStock = p.hasSizes ? (sizeEntry?.stock ?? 0) : p.stock

    if (availableStock <= 0) {
      return {
        success: false,
        message: `"${p.name}"${size ? ` (${size})` : ''} is currently Out of Stock.`,
        stock: 0,
      }
    }

    const { cart } = getState()
    const currentInCart = (cart.cartItems || [])
      .filter((i) => i.productId === productId && (p.hasSizes ? i.size === size : true))
      .reduce((sum, i) => sum + (i.quantity || 1), 0)

    if (currentInCart + quantity > availableStock) {
      const remaining = Math.max(0, availableStock - currentInCart)
      return {
        success: false,
        message:
          currentInCart >= availableStock
            ? `Stock limit reached! You already have all ${availableStock} available units of "${p.name}"${size ? ` (${size})` : ''} in your cart.`
            : `Cannot add ${quantity} more. Stock limit of ${availableStock} reached (${currentInCart} already in cart, only ${remaining} available).`,
        stock: availableStock,
        currentInCart,
      }
    }

    const categoryName = p?.category?.name || p?.category || ''
    const isVehicle = categoryName === 'Motorcycles'
    const item = {
      cartItemId: makeCartItemId(productId, isVehicle, size),
      productId: p._id,
      name: p.name,
      price: p.price,
      image: p.images?.[0]?.url || '',
      category: categoryName,
      brand: p?.brand?.name || p?.brand || '',
      size,
      availableSizes: p.hasSizes ? (p.sizes || []) : [],
      inStock: availableStock,
      quantity: Math.min(quantity, availableStock),
      isVehicle,
      selected: true,
    }

    dispatch({ type: ADD_TO_CART, payload: item })
    return { success: true, message: `Added "${p.name}" to cart!` }
  } catch (error) {
    const err = getErrorMessage(error)
    console.error('addToCart error:', err)
    return { success: false, message: err }
  }
}

export const removeFromCart = (cartItemId) => (dispatch) => {
  dispatch({ type: REMOVE_ITEM_CART, payload: cartItemId })
}

export const updateCartItemQuantity = (cartItemId, quantity) => (dispatch) => {
  if (!Number.isInteger(quantity) || quantity < 1) return
  dispatch({ type: UPDATE_ITEM_CART, payload: { cartItemId, quantity } })
}

export const updateCartItemSize = (cartItemId, newSize) => (dispatch) => {
  if (!newSize) return
  dispatch({ type: UPDATE_CART_ITEM_SIZE, payload: { cartItemId, newSize } })
}

export const selectCartItem = (cartItemId, selected) => (dispatch) => {
  dispatch({ type: SELECT_CART_ITEM, payload: { cartItemId, selected } })
}

export const selectAllCartItems = (selected) => (dispatch) => {
  dispatch({ type: SELECT_ALL_CART_ITEMS, payload: selected })
}


export const saveShippingInfo = (shippingInfo) => (dispatch) => {
  dispatch({ type: SAVE_SHIPPING_INFO, payload: shippingInfo })
}

// Drop checkout contact/address data when the signed-in account changes so
// one customer's details are never shown to another.
export const clearShippingInfo = () => (dispatch) => {
  dispatch({ type: CLEAR_SHIPPING_INFO })
}

export const clearCart = () => (dispatch) => {
  dispatch({ type: CLEAR_CART })
}

// Remove only the cart items that were successfully processed
export const clearSuccessfulItems = (cartItemIds) => (dispatch) => {
  dispatch({ type: CLEAR_SELECTED_ITEMS, payload: cartItemIds })
}
