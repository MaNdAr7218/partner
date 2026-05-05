import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  Switch,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Colors } from "../../constants/theme";
import { partnerService } from "../../services/partnerService";

export default function HomeScreen() {
  const [isOnline, setIsOnline] = useState(true);
  const [orders, setOrders] = useState<any[]>([]);
  const [partnerName, setPartnerName] = useState("Partner");
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ today: 0, active: 0, completed: 0, cancelled: 0 });

  const loadData = useCallback(async () => {
    try {
      const [availableOrders, profile, activeOrders, completedOrders, cancelledOrders] =
        await Promise.all([
          partnerService.getOrders(),
          partnerService.getProfile(),
          partnerService.getMyOrders(),
          partnerService.getOrderHistory("completed"),
          partnerService.getOrderHistory("cancelled"),
        ]);

      const pendingOnly = (availableOrders || []).filter(
        (o: any) => String(o.status).toLowerCase() === "pending"
      );
      setOrders(pendingOnly);

      if (profile?.name) {
        setPartnerName(profile.name);
        setIsOnline(profile.is_available ?? true);
      }

      setStats({
        today: (activeOrders?.length || 0) + (availableOrders?.length || 0),
        active: activeOrders?.length || 0,
        completed: completedOrders?.length || 0,
        cancelled: cancelledOrders?.length || 0,
      });
    } catch (error) {
      console.error("Failed to load home data:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const handleAccept = async (orderId: number) => {
    try {
      await partnerService.acceptOrder(orderId);
      Alert.alert("Success", "Order accepted! Check your Orders tab.");
      loadData();
    } catch (error) {
      Alert.alert("Error", "Failed to accept order");
    }
  };

  const handleReject = async (orderId: number) => {
    Alert.alert("Reject Order", "Are you sure you want to reject this order?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Reject",
        style: "destructive",
        onPress: async () => {
          try {
            await partnerService.rejectOrder(orderId);
            Alert.alert("Rejected", "Order has been rejected.");
            loadData();
          } catch (error) {
            Alert.alert("Error", "Failed to reject order");
          }
        },
      },
    ]);
  };

  const handleToggleOnline = async (val: boolean) => {
    // Optimistic UI update
    setIsOnline(val);
    try {
      const res = await partnerService.toggleAvailability();
      // Use the actual backend state just to be sure
      if (res && typeof res.is_available === 'boolean') {
        setIsOnline(res.is_available);
      }
    } catch (error) {
      // Revert on error
      setIsOnline(!val);
      Alert.alert("Error", "Failed to update online status");
    }
  };

  const sortedOrders = [...orders].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color={Colors.light.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Welcome */}
      <Text style={styles.welcome}>Welcome back,</Text>
      <Text style={styles.name}>{partnerName}</Text>

      {/* Online Card */}
      <View style={styles.card}>
        <View>
          <Text style={styles.cardTitle}>
            {isOnline ? "You're Online" : "You're Offline"}
          </Text>
          <Text style={styles.cardSubtitle}>
            {isOnline ? "Ready to receive orders" : "Go online to receive orders"}
          </Text>
        </View>
        <Switch
          value={isOnline}
          onValueChange={handleToggleOnline}
          trackColor={{ false: "#ccc", true: Colors.light.primary }}
        />
      </View>

      {/* Stats */}
      <View style={styles.statsContainer}>
        <View style={styles.statBox}>
          <Text style={styles.statNumber}>{stats.today}</Text>
          <Text style={styles.statLabel}>Today</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statNumber}>{stats.active}</Text>
          <Text style={styles.statLabel}>Active</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statNumber}>{stats.completed}</Text>
          <Text style={styles.statLabel}>Done</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statNumber}>{stats.cancelled}</Text>
          <Text style={styles.statLabel}>Cancelled</Text>
        </View>
      </View>

      {/* 🔥 INCOMING ORDERS */}
      <Text style={styles.sectionTitle}>New Incoming Orders</Text>

      {sortedOrders.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>📭</Text>
          <Text style={styles.emptyText}>No new orders right now</Text>
          <Text style={styles.emptySubtext}>Pull down to refresh</Text>
        </View>
      ) : (
        sortedOrders.map((order, index) => (
          <View key={order.order_id || order.id} style={styles.orderCard}>
            {/* Header Row */}
            <View style={styles.orderHeader}>
              <Text style={styles.orderId}>
                Order #{String(order.order_id || order.id).slice(-4)}
              </Text>
              {index === 0 && (
                <View style={styles.newBadge}>
                  <Text style={styles.newBadgeText}>NEW</Text>
                </View>
              )}
            </View>

            {/* Order Info */}
            <View style={styles.orderInfo}>
              <Text style={styles.orderInfoRow}>
                👤 {order.customer_name || "Customer"}
              </Text>
              <Text style={styles.orderInfoRow}>
                ♻️ {order.scrap_types?.join(", ") || "Mixed Scrap"}
              </Text>
              <Text style={styles.orderInfoRow}>
                📅 {order.pickup_date || "Not scheduled"}
              </Text>
              <Text style={styles.orderInfoRow}>
                ⏰ {order.time_slot || "Flexible"}
              </Text>
              <Text style={styles.orderInfoRow}>
                ⏳{" "}
                {new Date(order.created_at).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Text>
            </View>

            {/* Action Buttons */}
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.acceptBtn}
                onPress={() => handleAccept(order.order_id || order.id)}
              >
                <Text style={styles.acceptBtnText}>✓ Accept</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.rejectBtn}
                onPress={() => handleReject(order.order_id || order.id)}
              >
                <Text style={styles.rejectBtnText}>✕ Reject</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}

      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.light.background,
    flex: 1,
    padding: 16,
  },
  welcome: {
    color: Colors.light.gray,
    fontSize: 14,
  },
  name: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 16,
  },
  card: {
    backgroundColor: Colors.light.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
  },
  cardSubtitle: {
    color: Colors.light.gray,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 12,
    marginTop: 8,
  },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  statBox: {
    backgroundColor: Colors.light.card,
    width: "23%",
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
  },
  statNumber: {
    fontSize: 20,
    fontWeight: "bold",
    color: Colors.light.primary,
  },
  statLabel: {
    color: Colors.light.gray,
    fontSize: 12,
    marginTop: 2,
  },
  // Order Card
  orderCard: {
    backgroundColor: Colors.light.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: Colors.light.primary,
  },
  orderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  orderId: {
    fontWeight: "bold",
    fontSize: 16,
  },
  newBadge: {
    backgroundColor: "#10B981",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  newBadgeText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "700",
  },
  orderInfo: {
    marginBottom: 12,
  },
  orderInfoRow: {
    fontSize: 14,
    color: "#374151",
    marginBottom: 3,
  },
  actionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  acceptBtn: {
    flex: 1,
    backgroundColor: Colors.light.primary,
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  acceptBtnText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 15,
  },
  rejectBtn: {
    flex: 1,
    backgroundColor: "#FEE2E2",
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  rejectBtnText: {
    color: "#EF4444",
    fontWeight: "700",
    fontSize: 15,
  },
  // Empty state
  emptyCard: {
    backgroundColor: Colors.light.card,
    borderRadius: 14,
    padding: 30,
    alignItems: "center",
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: 10,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: "600",
    color: Colors.light.gray,
  },
  emptySubtext: {
    fontSize: 13,
    color: "#9CA3AF",
    marginTop: 4,
  },
});