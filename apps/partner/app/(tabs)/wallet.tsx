import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Image,
  Clipboard,
} from "react-native";
import { Colors } from "../../constants/theme";
import { walletService, WalletData, WalletTransaction } from "../../services/walletService";
import * as ImagePicker from "expo-image-picker";

// ── Hardcoded Kabadiman UPI details (change before production) ──
const UPI_ID = "kabadiman@upi";
const UPI_NAME = "Kabadiman Platform";
const UPI_QR_URL =
  "https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=upi://pay?pa=kabadiman@upi%26pn=Kabadiman%26cu=INR";

const QUICK_AMOUNTS = [200, 500, 1000, 2000];

export default function WalletScreen() {
  const [walletData, setWalletData] = useState<WalletData>({ balance: 0, transactions: [] });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal state
  const [showTopupModal, setShowTopupModal] = useState(false);
  const [topupMethod, setTopupMethod] = useState<"demo" | "upi" | "cash">("demo");
  const [topupAmount, setTopupAmount] = useState("500");
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [upiCopied, setUpiCopied] = useState(false);

  const loadWallet = useCallback(async () => {
    try {
      const data = await walletService.getWallet();
      setWalletData(data);
    } catch (error) {
      console.error("Failed to load wallet:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadWallet(); }, [loadWallet]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadWallet();
    setRefreshing(false);
  }, [loadWallet]);

  const handleCopyUPI = () => {
    Clipboard.setString(UPI_ID);
    setUpiCopied(true);
    setTimeout(() => setUpiCopied(false), 2000);
  };

  const handlePickScreenshot = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
      });
      if (!result.canceled && result.assets[0]) {
        setScreenshot(result.assets[0].uri);
      }
    } catch {
      Alert.alert("Error", "Could not pick image");
    }
  };

  const handleSubmitTopup = async () => {
    const amount = parseFloat(topupAmount);
    if (!amount || amount <= 0) {
      Alert.alert("Invalid Amount", "Please enter a valid amount.");
      return;
    }
    if (topupMethod === "upi" && !screenshot) {
      Alert.alert("Screenshot Required", "Please upload your UPI payment screenshot.");
      return;
    }

    setSubmitting(true);
    try {
      if (topupMethod === "demo") {
        const res = await walletService.demoTopup(amount);
        setShowTopupModal(false);
        await loadWallet();
        Alert.alert("✅ Money Added!", `₹${amount} has been instantly credited to your wallet.\n\nNew balance: ₹${res.balance}`);
      } else {
        await walletService.requestTopup(amount, topupMethod as "upi" | "cash", screenshot || undefined);
        setShowTopupModal(false);
        Alert.alert(
          "Request Submitted",
          topupMethod === "upi"
            ? `Your UPI top-up request of ₹${amount} has been submitted with screenshot. Admin will credit within 30 minutes.`
            : `Your cash top-up request of ₹${amount} has been submitted. Admin will credit after verification.`
        );
        loadWallet();
      }
      setTopupAmount("500");
      setScreenshot(null);
    } catch (error: any) {
      Alert.alert("Error", error?.message || "Failed to process top-up. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  };

  const getMethodIcon = (method: string | null) => {
    if (!method) return "💳";
    if (method === "upi") return "📱";
    if (method === "cash") return "💵";
    if (method === "commission") return "🏷️";
    if (method === "demo") return "🎁";
    return "💳";
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color={Colors.light.primary} />
      </View>
    );
  }

  const lowBalance = walletData.balance < 200;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Balance Card */}
      <View style={[styles.balanceCard, lowBalance && styles.balanceCardLow]}>
        <Text style={styles.balanceLabel}>Available Balance</Text>
        <Text style={styles.balanceAmount}>₹{walletData.balance.toLocaleString()}</Text>
        {lowBalance && (
          <View style={styles.lowBalanceBadge}>
            <Text style={styles.lowBalanceText}>⚠️ Low Balance — Top up to accept orders</Text>
          </View>
        )}
        <TouchableOpacity style={styles.topupButton} onPress={() => setShowTopupModal(true)}>
          <Text style={styles.topupText}>+ Add Money</Text>
        </TouchableOpacity>
      </View>

      {/* Info Card */}
      <View style={styles.infoCard}>
        <Text style={styles.infoText}>
          💡 Commission is automatically deducted after each completed order.
          Keep sufficient balance to avoid service interruption.
        </Text>
      </View>

      {/* Transactions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recent Transactions</Text>
        {walletData.transactions.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>💸</Text>
            <Text style={styles.emptyText}>No transactions yet</Text>
            <Text style={styles.emptySubtext}>Add money to get started</Text>
          </View>
        ) : (
          walletData.transactions.map((item) => (
            <View key={item.id} style={styles.transactionRow}>
              <Text style={styles.txIcon}>{getMethodIcon(item.payment_method)}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.transactionTitle}>{item.description || "Transaction"}</Text>
                <View style={styles.txMeta}>
                  <Text style={styles.transactionDate}>{formatDate(item.created_at)}</Text>
                  {item.status === "pending" && (
                    <View style={styles.pendingBadge}>
                      <Text style={styles.pendingText}>Pending</Text>
                    </View>
                  )}
                </View>
              </View>
              <Text style={[styles.amount, item.type === "credit" ? styles.credit : styles.debit]}>
                {item.type === "credit" ? "+" : "-"}₹{Math.abs(item.amount).toLocaleString()}
              </Text>
            </View>
          ))
        )}
      </View>

      {/* Top-up Modal */}
      <Modal visible={showTopupModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add Money to Wallet</Text>

            {/* Method Tabs */}
            <View style={styles.methodRow}>
              {(["demo", "upi", "cash"] as const).map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[styles.methodBtn, topupMethod === m && styles.methodSelected]}
                  onPress={() => setTopupMethod(m)}
                >
                  <Text style={[styles.methodText, topupMethod === m && styles.methodTextSelected]}>
                    {m === "demo" ? "🎁 Demo" : m === "upi" ? "📱 UPI" : "💵 Cash"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Amount */}
            <Text style={styles.fieldLabel}>Amount (₹)</Text>
            <View style={styles.quickAmounts}>
              {QUICK_AMOUNTS.map((a) => (
                <TouchableOpacity
                  key={a}
                  style={[styles.quickBtn, topupAmount === String(a) && styles.quickBtnSelected]}
                  onPress={() => setTopupAmount(String(a))}
                >
                  <Text style={[styles.quickBtnText, topupAmount === String(a) && styles.quickBtnTextSelected]}>
                    ₹{a}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              placeholder="Or enter custom amount"
              value={topupAmount}
              onChangeText={setTopupAmount}
            />

            {/* DEMO tab content */}
            {topupMethod === "demo" && (
              <View style={styles.demoNote}>
                <Text style={styles.demoNoteTitle}>🎁 Demo Mode</Text>
                <Text style={styles.demoNoteText}>
                  This instantly adds dummy money to your wallet for testing the app flow.
                  No real payment required.
                </Text>
              </View>
            )}

            {/* UPI tab content */}
            {topupMethod === "upi" && (
              <View>
                <Text style={styles.fieldLabel}>Scan & Pay</Text>
                <View style={styles.upiBox}>
                  <Image source={{ uri: UPI_QR_URL }} style={styles.qrImage} />
                  <Text style={styles.upiName}>{UPI_NAME}</Text>
                  <TouchableOpacity onPress={handleCopyUPI} style={styles.upiIdRow}>
                    <Text style={styles.upiId}>{UPI_ID}</Text>
                    <Text style={styles.copyBtn}>{upiCopied ? "✅ Copied" : "Copy"}</Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity style={styles.screenshotBtn} onPress={handlePickScreenshot}>
                  <Text style={styles.screenshotText}>
                    {screenshot ? "✅ Screenshot attached" : "📷 Upload Payment Screenshot"}
                  </Text>
                </TouchableOpacity>
                <Text style={styles.upiNote}>After paying, upload screenshot for admin verification.</Text>
              </View>
            )}

            {/* Cash tab content */}
            {topupMethod === "cash" && (
              <View style={styles.cashNote}>
                <Text style={styles.cashNoteText}>
                  💵 Visit the Kabadiman office to deposit cash. Provide your registered phone number.
                  Admin will credit within 24 hours.
                </Text>
              </View>
            )}

            {/* Actions */}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => { setShowTopupModal(false); setScreenshot(null); setTopupAmount("500"); }}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitBtn, submitting && { opacity: 0.5 }]}
                onPress={handleSubmitTopup}
                disabled={submitting}
              >
                {submitting
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.submitText}>
                      {topupMethod === "demo" ? "Add Instantly" : "Submit Request"}
                    </Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.light.background, padding: 16 },

  balanceCard: {
    backgroundColor: Colors.light.primary,
    borderRadius: 20,
    padding: 24,
    marginBottom: 16,
  },
  balanceCardLow: { backgroundColor: "#D97706" },
  balanceLabel: { color: "#fff", opacity: 0.85, fontSize: 13 },
  balanceAmount: { color: "#fff", fontSize: 38, fontWeight: "bold", marginVertical: 6 },
  lowBalanceBadge: {
    backgroundColor: "rgba(0,0,0,0.2)",
    borderRadius: 8,
    padding: 8,
    marginBottom: 12,
  },
  lowBalanceText: { color: "#fff", fontSize: 12, fontWeight: "600" },
  topupButton: {
    backgroundColor: "#fff",
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 4,
  },
  topupText: { color: Colors.light.primary, fontWeight: "700", fontSize: 15 },

  infoCard: {
    backgroundColor: Colors.light.card,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.light.border,
    marginBottom: 16,
  },
  infoText: { color: Colors.light.gray, lineHeight: 18, fontSize: 13 },

  section: { backgroundColor: Colors.light.card, borderRadius: 14, padding: 16 },
  sectionTitle: { fontWeight: "700", marginBottom: 14, fontSize: 15 },

  transactionRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    gap: 10,
  },
  txIcon: { fontSize: 22 },
  transactionTitle: { fontWeight: "600", fontSize: 13 },
  txMeta: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  transactionDate: { color: Colors.light.gray, fontSize: 11 },
  pendingBadge: { backgroundColor: "#FEF3C7", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  pendingText: { color: "#D97706", fontSize: 10, fontWeight: "600" },
  amount: { fontWeight: "700", fontSize: 15 },
  credit: { color: "#16A34A" },
  debit: { color: "#DC2626" },

  emptyContainer: { alignItems: "center", paddingVertical: 30 },
  emptyIcon: { fontSize: 36, marginBottom: 8 },
  emptyText: { color: Colors.light.gray, fontSize: 15, fontWeight: "600" },
  emptySubtext: { color: Colors.light.gray, fontSize: 13, marginTop: 4 },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: "90%",
  },
  modalTitle: { fontSize: 20, fontWeight: "700", marginBottom: 16 },
  fieldLabel: { fontSize: 12, fontWeight: "600", color: Colors.light.gray, marginBottom: 8, marginTop: 12 },

  methodRow: { flexDirection: "row", gap: 8, marginBottom: 4 },
  methodBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: "#F3F4F6", alignItems: "center" },
  methodSelected: { backgroundColor: Colors.light.primary },
  methodText: { fontWeight: "600", color: "#374151", fontSize: 12 },
  methodTextSelected: { color: "#fff" },

  quickAmounts: { flexDirection: "row", gap: 8, marginBottom: 10 },
  quickBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "transparent",
  },
  quickBtnSelected: { backgroundColor: Colors.light.primaryLight, borderColor: Colors.light.primary },
  quickBtnText: { fontWeight: "600", fontSize: 13, color: "#374151" },
  quickBtnTextSelected: { color: Colors.light.primary },

  input: {
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: 10,
    padding: 13,
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 4,
  },

  // Demo
  demoNote: {
    backgroundColor: "#F0FDF4",
    borderRadius: 12,
    padding: 14,
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#BBF7D0",
  },
  demoNoteTitle: { fontWeight: "700", color: "#166534", marginBottom: 4 },
  demoNoteText: { color: "#166534", fontSize: 13, lineHeight: 18 },

  // UPI
  upiBox: {
    backgroundColor: "#F9FAFB",
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.light.border,
    marginBottom: 10,
  },
  qrImage: { width: 180, height: 180, marginBottom: 10, borderRadius: 8 },
  upiName: { fontWeight: "700", fontSize: 15, marginBottom: 4 },
  upiIdRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  upiId: { color: Colors.light.primary, fontWeight: "600", fontSize: 14 },
  copyBtn: {
    backgroundColor: Colors.light.primary,
    color: "#fff",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    fontSize: 12,
    fontWeight: "700",
    overflow: "hidden",
  },
  screenshotBtn: {
    backgroundColor: "#F3F4F6",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
    marginBottom: 8,
  },
  screenshotText: { fontWeight: "600", color: "#374151" },
  upiNote: { color: Colors.light.gray, fontSize: 12, textAlign: "center", marginBottom: 4 },

  // Cash
  cashNote: {
    backgroundColor: "#FEF3C7",
    padding: 14,
    borderRadius: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#FCD34D",
  },
  cashNoteText: { color: "#92400E", fontSize: 13, lineHeight: 19 },

  // Actions
  modalActions: { flexDirection: "row", gap: 10, marginTop: 16 },
  cancelBtn: {
    flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: "#F3F4F6", alignItems: "center",
  },
  cancelText: { fontWeight: "600", color: "#374151" },
  submitBtn: {
    flex: 2, paddingVertical: 14, borderRadius: 12, backgroundColor: Colors.light.primary, alignItems: "center",
  },
  submitText: { fontWeight: "700", color: "#fff", fontSize: 15 },
});
