import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  ActivityIndicator,
  Linking,
  TextInput,
} from "react-native";
import { Colors } from "../constants/theme";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Platform } from "react-native";
import {
  getPartnerOrderById,
  markOnTheWay,
  markArrived,
  startCollection,
  verifyOtp,
} from "../services/orderService";
import { partnerService } from "../services/partnerService";
import {
  startTracking,
  stopTracking,
  isTracking,
  getCurrentPosition,
  requestLocationPermission,
} from "../services/trackingService";

const getNativeMap = () => {
  if (Platform.OS === "web") return null;
  try {
    return require("../components/NativeMap").default;
  } catch (error) {
    console.error("Failed to load NativeMap", error);
    return null;
  }
};

export default function OrderDetails() {
  const NativeMap = getNativeMap();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const orderId = id || "0";

  const [orderData, setOrderData] = useState<any>(null);
  const [partnerCoords, setPartnerCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [trackingActive, setTrackingActive] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [isOtpVerified, setIsOtpVerified] = useState(false);

  // Track whether component is mounted to prevent state updates after unmount
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  // Fetch order data
  useEffect(() => {
    const fetchOrder = async () => {
      try {
        const data = await getPartnerOrderById(orderId);
        if (isMounted.current) setOrderData(data);
      } catch (err) {
        console.error("Failed to fetch order", err);
        if (isMounted.current) Alert.alert("Error", "Could not load order details");
      } finally {
        if (isMounted.current) setLoading(false);
      }
    };
    fetchOrder();
  }, [orderId]);

  // Auto-start tracking if order is already in a tracked status
  useEffect(() => {
    if (
      orderData &&
      ["on_the_way", "arrived", "collecting"].includes(orderData.status) &&
      !isTracking()
    ) {
      handleStartTracking();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderData?.status]);

  // Cleanup: stop tracking when leaving this screen
  useEffect(() => {
    return () => {
      // Only stop if order is completed/cancelled — otherwise keep tracking
      // in case the user navigates back from collection screen
      if (
        orderData &&
        ["completed", "cancelled", "invoice_submitted"].includes(orderData.status)
      ) {
        stopTracking();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderData?.status]);

  const handleStartTracking = useCallback(async () => {
    const success = await startTracking(Number(orderId), {
      onLocation: (coords) => {
        if (isMounted.current) {
          setPartnerCoords(coords);
        }
      },
      onError: (error) => {
        if (isMounted.current) {
          setErrorMsg(error);
        }
      },
    });

    if (isMounted.current) {
      setTrackingActive(success);
      if (success) setShowMap(true);
    }
  }, [orderId]);

  const refreshOrder = async () => {
    try {
      const data = await getPartnerOrderById(orderId);
      if (isMounted.current) setOrderData(data);
    } catch (err) {
      console.error("Failed to refresh order", err);
    }
  };

  // ─── Action Handlers ───────────────────────────

  // Start Journey: permission → get initial location → mark on_the_way → start tracking
  const handleStartJourney = async () => {
    setActionLoading(true);
    try {
      // Request permission first
      const granted = await requestLocationPermission();
      if (!granted) {
        Alert.alert("Error", "Location permission is required to start journey");
        setActionLoading(false);
        return;
      }

      // Get initial position and send to backend
      const coords = await getCurrentPosition();
      if (coords && isMounted.current) {
        setPartnerCoords(coords);
      }

      // Mark order as on_the_way
      await markOnTheWay(orderId);
      await refreshOrder();

      // Start continuous tracking
      await handleStartTracking();
    } catch (err) {
      Alert.alert("Error", "Failed to start journey");
    } finally {
      if (isMounted.current) setActionLoading(false);
    }
  };

  // Navigate: open external maps app
  const handleNavigate = () => {
    if (!orderData?.latitude || !orderData?.longitude) {
      Alert.alert("Error", "Customer location not available");
      return;
    }
    const url = Platform.select({
      ios: `maps:0,0?q=${orderData.latitude},${orderData.longitude}`,
      android: `geo:0,0?q=${orderData.latitude},${orderData.longitude}`,
      default: `https://www.google.com/maps/dir/?api=1&destination=${orderData.latitude},${orderData.longitude}`,
    });
    if (url) Linking.openURL(url);
  };

  // Mark Arrived
  const handleMarkArrived = async () => {
    setActionLoading(true);
    try {
      await markArrived(orderId);
      await refreshOrder();
    } catch (err) {
      Alert.alert("Error", "Failed to mark arrived");
    } finally {
      if (isMounted.current) setActionLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpInput.trim() || otpInput.length !== 4) {
      Alert.alert("Error", "Please enter the 4-digit OTP provided by the customer");
      return;
    }
    setActionLoading(true);
    try {
      await verifyOtp(orderId, otpInput);
      if (isMounted.current) {
        setIsOtpVerified(true);
        Alert.alert("Success", "OTP Verified Successfully!");
      }
      await refreshOrder();
    } catch (err: any) {
      Alert.alert("Error", err.message || "Invalid OTP. Please check again.");
    } finally {
      if (isMounted.current) setActionLoading(false);
    }
  };

  // Start Collection
  const handleStartCollection = async () => {
    setActionLoading(true);
    try {
      await startCollection(orderId);
      // Stop tracking — collection doesn't need it
      stopTracking();
      if (isMounted.current) {
        setTrackingActive(false);
      }
      router.push({ pathname: "/collection", params: { orderId } } as any);
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to start collection.");
    } finally {
      if (isMounted.current) setActionLoading(false);
    }
  };

  // ─── Render ────────────────────────────────────

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color={Colors.light.primary} />
      </View>
    );
  }

  if (!orderData) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <Text style={{ color: Colors.light.gray }}>Order not found</Text>
      </View>
    );
  }

  const status = orderData.status || "assigned";
  const stepIndex = getStepIndex(status);

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace("/(tabs)");
          }
        }}>
          <Text style={styles.backBtn}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.heading}>
          Order #{String(orderData.order_id).slice(-4)}
        </Text>
        {trackingActive && (
          <View style={styles.trackingBadge}>
            <View style={styles.trackingDot} />
            <Text style={styles.trackingText}>Live</Text>
          </View>
        )}
      </View>

      {/* STATUS STEPS */}
      <View style={styles.steps}>
        {["Assigned", "On Way", "Arrived", "Collecting", "Done"].map(
          (s, i) => (
            <View key={i} style={styles.stepItem}>
              <View
                style={[
                  styles.stepCircle,
                  i <= stepIndex && styles.stepActive,
                ]}
              >
                <Text
                  style={[
                    styles.stepNumber,
                    i <= stepIndex && { color: "#fff" },
                  ]}
                >
                  {i + 1}
                </Text>
              </View>
              <Text style={styles.stepLabel}>{s}</Text>
            </View>
          )
        )}
      </View>

      {/* ORDER INFO CARD */}
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>Order Details</Text>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Customer</Text>
          <Text style={styles.infoValue}>
            {orderData.customer_name || "N/A"}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Phone</Text>
          <Text style={styles.infoValue}>{orderData.phone || "N/A"}</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Address</Text>
          <Text style={styles.infoValue}>
            {orderData.address_text || "Not available"}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Date</Text>
          <Text style={styles.infoValue}>
            {orderData.pickup_date || "Not scheduled"}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Time Slot</Text>
          <Text style={styles.infoValue}>
            {orderData.time_slot || "Flexible"}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Scrap Types</Text>
          <Text style={styles.infoValue}>
            {orderData.scrap_types?.join(", ") || "Mixed"}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Status</Text>
          <View style={[styles.statusBadge, getStatusColor(status)]}>
            <Text style={styles.statusBadgeText}>{formatStatus(status)}</Text>
          </View>
        </View>
      </View>

      {/* MAP — shows when tracking is active */}
      {showMap &&
        ["on_the_way", "arrived", "collecting"].includes(status) && (
          <View style={styles.mapContainer}>
            {Platform.OS === "web" ? (
              <Text>Map not supported on web</Text>
            ) : errorMsg ? (
              <Text style={styles.errorText}>{errorMsg}</Text>
            ) : partnerCoords && NativeMap ? (
              <NativeMap
                userLat={orderData.latitude || 19.076}
                userLng={orderData.longitude || 72.8777}
                partnerLat={partnerCoords.latitude}
                partnerLng={partnerCoords.longitude}
              />
            ) : (
              <View style={styles.loadingMap}>
                <ActivityIndicator size="small" color={Colors.light.primary} />
                <Text style={styles.gray}>Acquiring location...</Text>
              </View>
            )}
          </View>
        )}

      {/* ACTION BUTTONS */}
      <View style={styles.actionsContainer}>
        {status === "assigned" && (
          <>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleStartJourney}
              disabled={actionLoading}
            >
              {actionLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryText}>🚀 Start Journey</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.rejectBtn}
              onPress={() => {
                Alert.alert("Reject Order", "Are you sure you want to reject this order?", [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Reject",
                    style: "destructive",
                    onPress: async () => {
                      try {
                        await partnerService.rejectOrder(Number(orderId));
                        Alert.alert("Rejected", "Order has been rejected.");
                        if (router.canGoBack()) {
                          router.back();
                        } else {
                          router.replace("/(tabs)");
                        }
                      } catch (error) {
                        Alert.alert("Error", "Failed to reject order");
                      }
                    },
                  },
                ]);
              }}
            >
              <Text style={styles.rejectBtnText}>✕ Reject Order</Text>
            </TouchableOpacity>
          </>
        )}

        {status === "on_the_way" && (
          <>
            <TouchableOpacity
              style={styles.navigateBtn}
              onPress={handleNavigate}
            >
              <Text style={styles.navigateBtnText}>🗺️ Navigate</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleMarkArrived}
              disabled={actionLoading}
            >
              {actionLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryText}>📍 Mark Arrived</Text>
              )}
            </TouchableOpacity>
          </>
        )}

        {status === "arrived" && (
          <View style={styles.otpContainer}>
            {orderData?.otp_verified || isOtpVerified ? (
              <View style={styles.completedCard}>
                <Text style={styles.completedText}>✅ OTP Verified</Text>
                <TouchableOpacity
                  style={[styles.primaryBtn, { marginTop: 16, width: '100%' }]}
                  onPress={handleStartCollection}
                  disabled={actionLoading}
                >
                  {actionLoading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.primaryText}>📦 Start Collection</Text>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <Text style={styles.otpLabel}>Enter Customer OTP to start collection:</Text>
                <TextInput
                  style={styles.otpInput}
                  placeholder="e.g. 1234"
                  keyboardType="number-pad"
                  maxLength={4}
                  value={otpInput}
                  onChangeText={setOtpInput}
                  editable={!actionLoading}
                />
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={handleVerifyOtp}
                  disabled={actionLoading}
                >
                  {actionLoading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.primaryText}>✅ Verify OTP</Text>
                  )}
                </TouchableOpacity>
              </>
            )}
          </View>
        )}

        {status === "collecting" && (
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() =>
              router.push({
                pathname: "/collection",
                params: { orderId },
              } as any)
            }
          >
            <Text style={styles.primaryText}>📦 Continue Collection</Text>
          </TouchableOpacity>
        )}

        {["invoice_submitted", "invoice_approved"].includes(status) && (
          <View style={styles.completedCard}>
             <Text style={[styles.completedText, { color: Colors.light.primary }]}>
                {status === "invoice_submitted" ? "📝 Invoice Submitted" : "✅ Invoice Approved"}
             </Text>
             <Text style={styles.completedAmount}>
                Waiting for {status === "invoice_submitted" ? "Admin Approval" : "Payment Confirmation"}
             </Text>
             <TouchableOpacity
               style={[styles.primaryBtn, { marginTop: 16, width: '100%' }]}
               onPress={() =>
                 router.push({
                   pathname: "/invoice",
                   params: { orderId },
                 } as any)
               }
             >
               <Text style={styles.primaryText}>View Invoice & Complete →</Text>
             </TouchableOpacity>
          </View>
        )}

        {status === "completed" && (
          <View style={styles.completedCard}>
            <Text style={styles.completedText}>✅ Order Completed</Text>
            {orderData.customer_amount && (
              <Text style={styles.completedAmount}>
                Amount: ₹{orderData.customer_amount}
              </Text>
            )}
          </View>
        )}
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const getStepIndex = (status: string) => {
  const map: Record<string, number> = {
    assigned: 0,
    on_the_way: 1,
    arrived: 2,
    collecting: 3,
    invoice_submitted: 4,
    completed: 4,
    cancelled: -1,
  };
  return map[status] ?? 0;
};

const getStatusColor = (status: string) => {
  const map: Record<string, object> = {
    assigned: { backgroundColor: "#F59E0B" },
    on_the_way: { backgroundColor: "#3B82F6" },
    arrived: { backgroundColor: "#6366F1" },
    collecting: { backgroundColor: "#8B5CF6" },
    invoice_submitted: { backgroundColor: "#10B981" },
    completed: { backgroundColor: "#059669" },
    cancelled: { backgroundColor: "#EF4444" },
  };
  return map[status] || { backgroundColor: "#9CA3AF" };
};

const formatStatus = (status: string) =>
  status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
    padding: 16,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 12,
  },
  backBtn: {
    color: Colors.light.primary,
    fontSize: 16,
    fontWeight: "600",
  },
  heading: { fontSize: 20, fontWeight: "700", flex: 1 },

  // Live tracking badge
  trackingBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 5,
  },
  trackingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#10B981",
  },
  trackingText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#059669",
  },

  // Steps
  steps: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginVertical: 12,
    backgroundColor: Colors.light.card,
    borderRadius: 12,
    padding: 14,
  },
  stepItem: { alignItems: "center", flex: 1 },
  stepCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
  },
  stepActive: {
    backgroundColor: Colors.light.primary,
  },
  stepNumber: { fontWeight: "600", fontSize: 13, color: "#9CA3AF" },
  stepLabel: { fontSize: 10, marginTop: 4, color: Colors.light.gray },

  // Card
  card: {
    backgroundColor: Colors.light.card,
    padding: 16,
    borderRadius: 14,
    marginVertical: 8,
  },
  cardSectionTitle: {
    fontWeight: "700",
    fontSize: 16,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  infoLabel: {
    color: Colors.light.gray,
    fontSize: 14,
  },
  infoValue: {
    fontWeight: "600",
    fontSize: 14,
    maxWidth: "60%",
    textAlign: "right",
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusBadgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
  },

  // Map
  mapContainer: {
    height: 220,
    borderRadius: 12,
    overflow: "hidden",
    marginVertical: 8,
    backgroundColor: "#eee",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingMap: {
    alignItems: "center",
    gap: 8,
  },
  gray: { color: Colors.light.gray },
  errorText: { color: "red", padding: 10 },

  // Actions
  actionsContainer: {
    marginTop: 8,
    gap: 10,
  },
  primaryBtn: {
    backgroundColor: Colors.light.primary,
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  primaryText: { color: "#fff", fontWeight: "700", fontSize: 16 },

  navigateBtn: {
    backgroundColor: "#3B82F6",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  navigateBtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },

  rejectBtn: {
    backgroundColor: "#FEE2E2",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  rejectBtnText: { color: "#EF4444", fontWeight: "700", fontSize: 16 },

  otpContainer: {
    backgroundColor: Colors.light.card,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  otpLabel: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8,
    color: Colors.light.gray,
  },
  otpInput: {
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    padding: 12,
    fontSize: 18,
    letterSpacing: 4,
    textAlign: "center",
    marginBottom: 12,
    backgroundColor: "#F9FAFB",
  },
  completedCard: {
    backgroundColor: "#ECFDF5",
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
  },
  completedText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#059669",
  },
  completedAmount: {
    fontSize: 16,
    fontWeight: "600",
    color: "#374151",
    marginTop: 6,
  },
});
