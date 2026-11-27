import {
  RIDER_ORDERS_REQUEST,
  RIDER_ORDERS_SUCCESS,
  RIDER_ORDERS_FAIL,
  RIDERS_REQUEST,
  RIDERS_SUCCESS,
  RIDERS_FAIL,
  RIDER_UPLOAD_REQUEST,
  RIDER_UPLOAD_SUCCESS,
  RIDER_UPLOAD_FAIL,
  RIDER_UPLOAD_RESET,
  ASSIGN_RIDER_REQUEST,
  ASSIGN_RIDER_SUCCESS,
  ASSIGN_RIDER_FAIL,
  ASSIGN_RIDER_RESET,
  REVIEW_SHIPMENT_REQUEST,
  REVIEW_SHIPMENT_SUCCESS,
  REVIEW_SHIPMENT_FAIL,
  REVIEW_SHIPMENT_RESET,
  CLEAR_RIDER_ERRORS,
  RIDER_APPLICATION_REQUEST,
  RIDER_APPLICATION_SUCCESS,
  RIDER_APPLICATION_FAIL,
  RIDER_APPLICATION_RESET,
  RIDER_APPLICATIONS_REQUEST,
  RIDER_APPLICATIONS_SUCCESS,
  RIDER_APPLICATIONS_FAIL,
  RIDER_APPLICATION_REVIEW_REQUEST,
  RIDER_APPLICATION_REVIEW_SUCCESS,
  RIDER_APPLICATION_REVIEW_FAIL,
  RIDER_APPLICATION_REVIEW_RESET,
} from "../constants/riderConstants";

export const riderOrdersReducer = (state = { orders: [] }, action) => {
  switch (action.type) {
    case RIDER_ORDERS_REQUEST:
      return { ...state, loading: true };
    case RIDER_ORDERS_SUCCESS:
      return { loading: false, orders: action.payload };
    case RIDER_ORDERS_FAIL:
      return { ...state, loading: false, error: action.payload };
    case CLEAR_RIDER_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

export const ridersReducer = (state = { riders: [] }, action) => {
  switch (action.type) {
    case RIDERS_REQUEST:
      return { ...state, loading: true };
    case RIDERS_SUCCESS:
      return { loading: false, riders: action.payload };
    case RIDERS_FAIL:
      return { ...state, loading: false, error: action.payload };
    case CLEAR_RIDER_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

export const riderUploadReducer = (state = {}, action) => {
  switch (action.type) {
    case RIDER_UPLOAD_REQUEST:
      return { loading: true, error: null };
    case RIDER_UPLOAD_SUCCESS:
      return { loading: false, success: true, order: action.payload };
    case RIDER_UPLOAD_FAIL:
      return { loading: false, success: false, error: action.payload };
    case RIDER_UPLOAD_RESET:
      return {};
    case CLEAR_RIDER_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

export const assignRiderReducer = (state = {}, action) => {
  switch (action.type) {
    case ASSIGN_RIDER_REQUEST:
      return { loading: true, error: null };
    case ASSIGN_RIDER_SUCCESS:
      return { loading: false, success: true, order: action.payload };
    case ASSIGN_RIDER_FAIL:
      return { loading: false, success: false, error: action.payload };
    case ASSIGN_RIDER_RESET:
      return {};
    case CLEAR_RIDER_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

export const proofReviewReducer = (state = {}, action) => {
  switch (action.type) {
    case REVIEW_SHIPMENT_REQUEST:
      return { loading: true, error: null };
    case REVIEW_SHIPMENT_SUCCESS:
      return { loading: false, success: true, order: action.payload };
    case REVIEW_SHIPMENT_FAIL:
      return { loading: false, success: false, error: action.payload };
    case REVIEW_SHIPMENT_RESET:
      return {};
    case CLEAR_RIDER_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

export const riderApplicationReducer = (
  state = { application: {}, role: null },
  action,
) => {
  switch (action.type) {
    case RIDER_APPLICATION_REQUEST:
      return { ...state, loading: true, error: null };
    case RIDER_APPLICATION_SUCCESS:
      return {
        loading: false,
        success: true,
        application: action.payload.application || {},
        role: action.payload.role || state.role,
      };
    case RIDER_APPLICATION_FAIL:
      return { ...state, loading: false, success: false, error: action.payload };
    case RIDER_APPLICATION_RESET:
      return { application: {}, role: null };
    default:
      return state;
  }
};

export const riderApplicationsReducer = (state = { applications: [] }, action) => {
  switch (action.type) {
    case RIDER_APPLICATIONS_REQUEST:
      return { ...state, loading: true, error: null };
    case RIDER_APPLICATIONS_SUCCESS:
      return { loading: false, applications: action.payload };
    case RIDER_APPLICATIONS_FAIL:
      return { ...state, loading: false, error: action.payload };
    default:
      return state;
  }
};

export const riderApplicationReviewReducer = (state = {}, action) => {
  switch (action.type) {
    case RIDER_APPLICATION_REVIEW_REQUEST:
      return { loading: true, error: null };
    case RIDER_APPLICATION_REVIEW_SUCCESS:
      return { loading: false, success: true, payload: action.payload };
    case RIDER_APPLICATION_REVIEW_FAIL:
      return { loading: false, success: false, error: action.payload };
    case RIDER_APPLICATION_REVIEW_RESET:
      return {};
    default:
      return state;
  }
};
