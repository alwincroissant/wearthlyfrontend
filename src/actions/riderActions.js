import axios from "axios";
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
import { UPDATE_PROFILE_SUCCESS } from "../constants/profileConstants";

const api = import.meta.env.VITE_API;

const getErrorMessage = (error) =>
  error?.response?.data?.message || error?.message || "Something went wrong";

// ── Rider dashboard ──────────────────────────────────────────────────────────

export const getRiderOrders = () => async (dispatch) => {
  try {
    dispatch({ type: RIDER_ORDERS_REQUEST });
    const { data } = await axios.get(`${api}/rider/orders`, { withCredentials: true });
    dispatch({
      type: RIDER_ORDERS_SUCCESS,
      payload: data.orders || data.data?.orders || [],
    });
  } catch (error) {
    dispatch({ type: RIDER_ORDERS_FAIL, payload: getErrorMessage(error) });
  }
};

const uploadProof = (orderId, file, endpoint, requestType, successType, failType) =>
  async (dispatch) => {
    const formData = new FormData();
    formData.append("proof", file);

    try {
      dispatch({ type: requestType });
      const { data } = await axios.post(`${api}${endpoint}`, formData, {
        withCredentials: true,
      });
      const order = data.order || data.data?.order;
      dispatch({ type: successType, payload: order });
      await dispatch(getRiderOrders());
      return { success: true, order, message: data.message };
    } catch (error) {
      const message = getErrorMessage(error);
      dispatch({ type: failType, payload: message });
      return { success: false, message };
    }
  };

export const uploadShipmentProof = (orderId, file) =>
  uploadProof(
    orderId,
    file,
    `/rider/order/${orderId}/shipment-proof`,
    RIDER_UPLOAD_REQUEST,
    RIDER_UPLOAD_SUCCESS,
    RIDER_UPLOAD_FAIL,
  );

export const uploadDeliveryProof = (orderId, file) =>
  uploadProof(
    orderId,
    file,
    `/rider/order/${orderId}/delivery-proof`,
    RIDER_UPLOAD_REQUEST,
    RIDER_UPLOAD_SUCCESS,
    RIDER_UPLOAD_FAIL,
  );

export const resetRiderUpload = () => (dispatch) => {
  dispatch({ type: RIDER_UPLOAD_RESET });
};

// ── Admin dispatch ───────────────────────────────────────────────────────────

export const getRiders = () => async (dispatch) => {
  try {
    dispatch({ type: RIDERS_REQUEST });
    const { data } = await axios.get(`${api}/admin/riders`, { withCredentials: true });
    dispatch({
      type: RIDERS_SUCCESS,
      payload: data.riders || data.data?.riders || [],
    });
  } catch (error) {
    dispatch({ type: RIDERS_FAIL, payload: getErrorMessage(error) });
  }
};

export const assignRider = (orderId, riderId) => async (dispatch) => {
  try {
    dispatch({ type: ASSIGN_RIDER_REQUEST });
    const { data } = await axios.put(
      `${api}/admin/order/${orderId}/assign-rider`,
      { riderId },
      { withCredentials: true },
    );
    const order = data.order || data.data?.order;
    dispatch({ type: ASSIGN_RIDER_SUCCESS, payload: order });
    return { success: true, order, message: data.message };
  } catch (error) {
    const message = getErrorMessage(error);
    dispatch({ type: ASSIGN_RIDER_FAIL, payload: message });
    return { success: false, message };
  }
};

export const reviewShipmentProof = (orderId, decision, note) => async (dispatch) => {
  try {
    dispatch({ type: REVIEW_SHIPMENT_REQUEST });
    const { data } = await axios.put(
      `${api}/admin/order/${orderId}/shipment-proof/review`,
      { decision, note },
      { withCredentials: true },
    );
    const order = data.order || data.data?.order;
    dispatch({ type: REVIEW_SHIPMENT_SUCCESS, payload: order });
    return { success: true, order, message: data.message };
  } catch (error) {
    const message = getErrorMessage(error);
    dispatch({ type: REVIEW_SHIPMENT_FAIL, payload: message });
    return { success: false, message };
  }
};

export const resetRiderActions = () => (dispatch) => {
  dispatch({ type: ASSIGN_RIDER_RESET });
  dispatch({ type: REVIEW_SHIPMENT_RESET });
};

export const clearRiderErrors = () => (dispatch) => {
  dispatch({ type: CLEAR_RIDER_ERRORS });
};

// ── Rider applications ───────────────────────────────────────────────────────

export const getMyRiderApplication = () => async (dispatch, getState) => {
  try {
    dispatch({ type: RIDER_APPLICATION_REQUEST });
    const { data } = await axios.get(`${api}/rider/application`, {
      withCredentials: true,
    });
    dispatch({
      type: RIDER_APPLICATION_SUCCESS,
      payload: {
        application: data.application || {},
        role: data.role,
      },
    });

    // Sync role/application status into auth without calling loadUser(), which
    // would flip auth.loading back on and show ProtectedRoute's spinner.
    const currentUser = getState().auth.user;
    const sync = {};
    if (data.role && data.role !== currentUser?.role) sync.role = data.role;
    if (
      data.application &&
      JSON.stringify(data.application) !== JSON.stringify(currentUser?.riderApplication || {})
    ) {
      sync.riderApplication = data.application;
    }
    if (Object.keys(sync).length) {
      dispatch({ type: UPDATE_PROFILE_SUCCESS, payload: sync });
    }

    return { success: true, ...data };
  } catch (error) {
    const message = getErrorMessage(error);
    dispatch({ type: RIDER_APPLICATION_FAIL, payload: message });
    return { success: false, message };
  }
};

export const applyForRider = ({
  contactNumber,
  vehicleType,
  plateNumber,
  licenseNumber,
  statement,
  file,
  licenseFile,
  orcrFile,
}) => async (dispatch) => {
  const formData = new FormData();
  formData.append("contactNumber", contactNumber || "");
  formData.append("vehicleType", vehicleType || "");
  formData.append("plateNumber", plateNumber || "");
  formData.append("licenseNumber", licenseNumber || "");
  formData.append("statement", statement || "");
  if (file) formData.append("verification", file);
  if (licenseFile) formData.append("license", licenseFile);
  if (orcrFile) formData.append("orcr", orcrFile);

  try {
    dispatch({ type: RIDER_APPLICATION_REQUEST });
    const { data } = await axios.post(`${api}/rider/application`, formData, {
      withCredentials: true,
    });
    dispatch({
      type: RIDER_APPLICATION_SUCCESS,
      payload: { application: data.application || {}, role: data.role || "customer" },
    });
    dispatch({
      type: UPDATE_PROFILE_SUCCESS,
      payload: {
        riderApplication: data.application || {},
        ...(data.role ? { role: data.role } : {}),
      },
    });
    return { success: true, application: data.application, message: data.message };
  } catch (error) {
    const message = getErrorMessage(error);
    dispatch({ type: RIDER_APPLICATION_FAIL, payload: message });
    return { success: false, message };
  }
};

export const resetRiderApplication = () => (dispatch) => {
  dispatch({ type: RIDER_APPLICATION_RESET });
};

export const getRiderApplications = (status = "pending") => async (dispatch) => {
  try {
    dispatch({ type: RIDER_APPLICATIONS_REQUEST });
    const { data } = await axios.get(`${api}/admin/rider-applications`, {
      params: { status },
      withCredentials: true,
    });
    dispatch({
      type: RIDER_APPLICATIONS_SUCCESS,
      payload: data.applications || data.data?.applications || [],
    });
  } catch (error) {
    dispatch({ type: RIDER_APPLICATIONS_FAIL, payload: getErrorMessage(error) });
  }
};

export const reviewRiderApplication = (userId, decision, note) => async (dispatch) => {
  try {
    dispatch({ type: RIDER_APPLICATION_REVIEW_REQUEST });
    const { data } = await axios.put(
      `${api}/admin/rider-application/${userId}/review`,
      { decision, note },
      { withCredentials: true },
    );
    dispatch({
      type: RIDER_APPLICATION_REVIEW_SUCCESS,
      payload: { application: data.application, role: data.role },
    });
    return { success: true, message: data.message };
  } catch (error) {
    const message = getErrorMessage(error);
    dispatch({ type: RIDER_APPLICATION_REVIEW_FAIL, payload: message });
    return { success: false, message };
  }
};

export const resetRiderApplicationReview = () => (dispatch) => {
  dispatch({ type: RIDER_APPLICATION_REVIEW_RESET });
};
