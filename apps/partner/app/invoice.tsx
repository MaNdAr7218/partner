import React, { useEffect, useState } from "react";
import {
  View, Text, StyleSheet, ActivityIndicator,
  TouchableOpacity, Alert, ScrollView,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { getPartnerOrderById, confirmPayment } from "../services/orderService";
import { Colors } from "../constants/theme";

const STATUS_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  invoice_submitted: { label: "⏳ Awaiting Admin Approval", color: "#B45309", bg: "#FFFBEB" },
  invoice_approved:  { label: "✅ Invoice Approved",         color: "#065F46", bg: "#ECFDF5" },
  completed:         { label: "🎉 Order Completed",          color: "#1D4ED8", bg: "#EFF6FF" },
};

export default function InvoiceScreen() {
  const router = useRouter();
  const { orderId } = useLocalSearchParams();
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);

  const fetchOrder = async () => {
    if (!orderId) return;
    try {
      const data = await getPartnerOrderById(orderId as string);
      setOrder(data);
    } catch (e) {
      console.error("Failed fetching invoice", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchOrder(); }, [orderId]);

  const handleConfirmPayment = async () => {
    Alert.alert(
      "Confirm Payment",
      `You are confirming that you have paid ₹${order?.customer_amount?.toFixed(2)} to the customer in cash.\n\nA commission of ₹${order?.commission?.toFixed(2)} will be deducted from your wallet.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Yes, Confirm",
          onPress: async () => {
            setConfirming(true);
            try {
              await confirmPayment(orderId as string);
              Alert.alert("🎉 Order Complete!", "Payment confirmed. Commission has been deducted from your wallet.", [
                { text: "OK", onPress: () => router.replace("/(tabs)") },
              ]);
            } catch (e: any) {
              const msg = e?.message || "Failed to confirm payment";
              if (msg.includes("Insufficient")) {
                Alert.alert(
                  "Low Wallet Balance",
                  "You don't have enough balance to complete this order. Please top up your wallet first.",
                  [
                    { text: "Top Up Now", onPress: () => router.push("/(tabs)/wallet") },
                    { text: "Cancel", style: "cancel" },
                  ]
                );
              } else {
                Alert.alert("Error", msg);
              }
            } finally {
              setConfirming(false);
            }
          },
        },
      ]
    );
  };

  if (loading || !order) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.light.primary} />
        <Text style={styles.loadingText}>Loading invoice…</Text>
      </View>
    );
  }

  const statusInfo = STATUS_LABELS[order.status] || {
    label: order.status, color: "#374151", bg: "#F3F4F6",
  };

  const isApproved = order.status === "invoice_approved";
  const isPending  = order.status === "invoice_submitted";
  const isDone     = order.status === "completed";

  const totalWeight = (order.items || []).reduce((s: number, i: any) => s + (i.weight || 0), 0);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Invoice</Text>
        <Text style={styles.headerOrderId}>Order #{order.order_id}</Text>
      </View>

      {/* Status Banner */}
      <View style={[styles.statusBanner, { backgroundColor: statusInfo.bg, borderColor: statusInfo.color + "40" }]}>
        <Text style={[styles.statusText, { color: statusInfo.color }]}>{statusInfo.label}</Text>
      </View>

      {/* Customer Info */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Customer Details</Text>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Name</Text>
          <Text style={styles.infoValue}>{order.customer_name || "—"}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Phone</Text>
          <Text style={styles.infoValue}>{order.phone || "—"}</Text>
        </View>
        {order.address_text ? (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Address</Text>
            <Text style={[styles.infoValue, { flex: 1 }]}>{order.address_text}</Text>
          </View>
        ) : null}
      </View>

      {/* Items Table */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Scrap Items Collected</Text>
        <View style={styles.tableHeader}>
          <Text style={[styles.tableCell, { flex: 2 }]}>Item</Text>
          <Text style={styles.tableCell}>Weight</Text>
          <Text style={styles.tableCell}>Rate</Text>
          <Text style={[styles.tableCell, { textAlign: "right" }]}>Total</Text>
        </View>
        <View style={styles.divider} />
        {(order.items || []).length === 0 ? (
          <Text style={styles.noItems}>No items recorded</Text>
        ) : (
          (order.items || []).map((item: any, i: number) => (
            <View key={i} style={styles.tableRow}>
              <Text style={[styles.tableCell, { flex: 2, fontWeight: "600" }]}>{item.scrap_type}</Text>
              <Text style={styles.tableCell}>{Number(item.weight || 0).toFixed(2)} kg</Text>
              <Text style={styles.tableCell}>₹{Number(item.price_per_kg || 0).toFixed(2)}/kg</Text>
              <Text style={[styles.tableCell, { textAlign: "right", fontWeight: "600" }]}>₹{Number(item.total_price || 0).toFixed(2)}</Text>
            </View>
          ))
        )}
        <View style={styles.divider} />
        <View style={styles.tableRow}>
          <Text style={[styles.tableCell, { flex: 2, color: Colors.light.gray }]}>Total Weight</Text>
          <Text style={[styles.tableCell, { fontWeight: "700" }]}>{totalWeight.toFixed(1)} kg</Text>
          <Text style={styles.tableCell} />
          <Text style={styles.tableCell} />
        </View>
      </View>

      {/* Financials */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Payment Breakdown</Text>
        <View style={styles.finRow}>
          <Text style={styles.finLabel}>Customer Payout (you pay them)</Text>
          <Text style={[styles.finValue, { color: "#DC2626" }]}>₹{order.customer_amount?.toFixed(2) ?? "—"}</Text>
        </View>
        <View style={styles.finRow}>
          <Text style={styles.finLabel}>Your Earnings (scrap resale)</Text>
          <Text style={[styles.finValue, { color: "#16A34A" }]}>₹{order.partner_amount?.toFixed(2) ?? "—"}</Text>
        </View>
        <View style={styles.divider} />
        <View style={[styles.finRow, styles.commissionRow]}>
          <Text style={[styles.finLabel, { color: Colors.light.primary, fontWeight: "700" }]}>
            Platform Commission (deducted)
          </Text>
          <Text style={[styles.finValue, { color: Colors.light.primary, fontWeight: "700" }]}>
            ₹{order.commission?.toFixed(2) ?? "—"}
          </Text>
        </View>
        <Text style={styles.commissionNote}>
          Commission = Your Earnings − Customer Payout. Deducted from your wallet on order completion.
        </Text>
      </View>

      {/* Action Buttons */}
      {isPending && (
        <View style={styles.waitingCard}>
          <ActivityIndicator size="small" color="#B45309" />
          <Text style={styles.waitingTitle}>Waiting for Admin Approval</Text>
          <Text style={styles.waitingText}>
            The admin is reviewing your invoice. You'll be able to confirm payment once approved.
          </Text>
          <TouchableOpacity onPress={fetchOrder} style={styles.refreshBtn}>
            <Text style={styles.refreshBtnText}>🔄 Refresh Status</Text>
          </TouchableOpacity>
        </View>
      )}

      {isApproved && (
        <View>
          <View style={styles.approvedBanner}>
            <Text style={styles.approvedText}>
              ✅ Invoice approved! Pay ₹{order.customer_amount?.toFixed(2)} to the customer in cash, then confirm below.
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.actionBtn, styles.payBtn, confirming && { opacity: 0.6 }]}
            onPress={handleConfirmPayment}
            disabled={confirming}
          >
            {confirming
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.actionBtnText}>💸 Payment Made to Customer</Text>
            }
          </TouchableOpacity>
          <TouchableOpacity style={styles.walletBtn} onPress={() => router.push("/(tabs)/wallet")}>
            <Text style={styles.walletBtnText}>Check Wallet Balance →</Text>
          </TouchableOpacity>
        </View>
      )}

      {isDone && (
        <View>
          <View style={[styles.approvedBanner, { backgroundColor: "#EFF6FF", borderColor: "#BFDBFE" }]}>
            <Text style={[styles.approvedText, { color: "#1D4ED8" }]}>
              🎉 Order completed! Commission of ₹{order.commission?.toFixed(2)} has been deducted from your wallet.
            </Text>
          </View>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: Colors.light.primary }]} onPress={() => router.replace("/(tabs)")}>
            <Text style={styles.actionBtnText}>Return to Dashboard</Text>
          </TouchableOpacity>
        </View>
      )}

      {!isPending && !isApproved && !isDone && (
        <TouchableOpacity style={[styles.actionBtn, { backgroundColor: Colors.light.gray }]} onPress={() => router.replace("/(tabs)")}>
          <Text style={styles.actionBtnText}>Back to Dashboard</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: "center", alignItems: "center", gap: 12 },
  loadingText: { color: Colors.light.gray, fontSize: 14 },
  container: { flex: 1, backgroundColor: Colors.light.background },

  header: {
    backgroundColor: Colors.light.primary,
    padding: 20,
    paddingTop: 50,
    paddingBottom: 24,
  },
  headerTitle: { color: "#fff", fontSize: 24, fontWeight: "800" },
  headerOrderId: { color: "rgba(255,255,255,0.75)", fontSize: 14, marginTop: 2 },

  statusBanner: {
    margin: 16,
    marginBottom: 0,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
  },
  statusText: { fontWeight: "700", fontSize: 14 },

  card: {
    backgroundColor: "#fff",
    margin: 16,
    marginBottom: 0,
    borderRadius: 14,
    padding: 16,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardTitle: { fontWeight: "700", fontSize: 14, color: Colors.light.gray, marginBottom: 12, textTransform: "uppercase", letterSpacing: 0.5 },

  infoRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  infoLabel: { color: Colors.light.gray, fontSize: 13, width: 70 },
  infoValue: { fontWeight: "600", fontSize: 13, color: "#111827" },

  tableHeader: { flexDirection: "row", marginBottom: 6 },
  tableRow: { flexDirection: "row", paddingVertical: 8 },
  tableCell: { flex: 1, fontSize: 13, color: "#374151" },
  noItems: { color: Colors.light.gray, textAlign: "center", paddingVertical: 12 },
  divider: { height: 1, backgroundColor: "#F3F4F6", marginVertical: 8 },

  finRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 8 },
  finLabel: { color: "#374151", fontSize: 13, flex: 1 },
  finValue: { fontWeight: "700", fontSize: 15 },
  commissionRow: { marginTop: 4 },
  commissionNote: { color: Colors.light.gray, fontSize: 11, marginTop: 6, lineHeight: 16 },

  waitingCard: {
    margin: 16,
    marginBottom: 0,
    backgroundColor: "#FFFBEB",
    borderRadius: 14,
    padding: 20,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#FCD34D",
    gap: 8,
  },
  waitingTitle: { fontWeight: "700", color: "#B45309", fontSize: 15, marginTop: 4 },
  waitingText: { color: "#92400E", textAlign: "center", fontSize: 13, lineHeight: 18 },
  refreshBtn: {
    marginTop: 6,
    backgroundColor: "#fff",
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#FCD34D",
  },
  refreshBtnText: { color: "#B45309", fontWeight: "700", fontSize: 13 },

  approvedBanner: {
    margin: 16,
    marginBottom: 0,
    backgroundColor: "#ECFDF5",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#6EE7B7",
  },
  approvedText: { color: "#065F46", fontWeight: "600", fontSize: 13, lineHeight: 19 },

  actionBtn: {
    margin: 16,
    marginBottom: 8,
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  payBtn: { backgroundColor: "#10B981" },
  actionBtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },

  walletBtn: {
    alignItems: "center",
    marginBottom: 8,
    paddingVertical: 8,
  },
  walletBtnText: { color: Colors.light.primary, fontWeight: "600", fontSize: 14 },
});
