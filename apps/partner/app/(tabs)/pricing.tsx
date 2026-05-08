import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
} from "react-native";
import { Colors } from "../../constants/theme";
import { fetchPrices, requestPriceUpdate } from "../../services/pricingService";

type PriceItem = {
  id: number;
  name: string;
  price_type: 'kg' | 'piece' | 'range';
  user_price: number;
  user_price_min: number | null;
  user_price_max: number | null;
  partner_price: number | null;
  partner_price_min: number | null;
  partner_price_max: number | null;
};

type Category = {
  category: string;
  category_id: number;
  items: PriceItem[];
};

export default function PricingScreen() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState<PriceItem | null>(null);
  const [newPrice, setNewPrice] = useState("");

  useEffect(() => {
    loadPrices();
  }, []);

  const loadPrices = async () => {
    try {
      const data = await fetchPrices();
      setCategories(data || []);
    } catch (error) {
      console.error("Failed to load prices:", error);
    } finally {
      setLoading(false);
    }
  };

  const toggleCategory = (categoryName: string) => {
    setExpandedCategory((prev) =>
      prev === categoryName ? null : categoryName
    );
  };

  const getCategoryIcon = (name: string): string => {
    const map: Record<string, string> = {
      Paper: "📰",
      Plastic: "♻️",
      Metal: "🔩",
      Glass: "🍾",
      "E-waste": "💻",
      "E-Waste": "💻",
      Cardboard: "📦",
      Rubber: "🛞",
      Textile: "👕",
      Battery: "🔋"
    };
    return map[name] || "📦";
  };

  const formatPrice = (price: number, min: number | null, max: number | null, type: string) => {
    if (type === 'range' && min !== null && max !== null) {
      return `₹${min} - ₹${max}`;
    }
    return `₹${price}`;
  };

  const handleRequestPriceUpdate = async () => {
    if (!newPrice || isNaN(Number(newPrice))) {
      Alert.alert("Invalid Input", "Please enter a valid number.");
      return;
    }
    
    try {
      if (!selectedItem) return;
      await requestPriceUpdate(selectedItem.id, Number(newPrice));
      Alert.alert(
        "Request Sent",
        `Your request to update the price of ${selectedItem?.name} to ₹${newPrice} has been sent to the Admin for approval.`
      );
      setEditModalVisible(false);
      setNewPrice("");
    } catch (error) {
      Alert.alert("Error", "Failed to send price update request. Please try again.");
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color={Colors.light.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>Your Scrap Rates</Text>
      <Text style={styles.subheader}>
        View and request updates to your current item rates
      </Text>

      {categories.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No pricing data available</Text>
          <Text style={styles.emptySubtext}>
            Contact admin to set up scrap categories
          </Text>
        </View>
      ) : (
        categories.map((cat) => (
          <View key={cat.category_id} style={styles.categoryCard}>
            <TouchableOpacity
              style={styles.categoryHeader}
              onPress={() => toggleCategory(cat.category)}
            >
              <View style={styles.categoryLeft}>
                <Text style={styles.categoryIcon}>
                  {getCategoryIcon(cat.category)}
                </Text>
                <Text style={styles.categoryName}>{cat.category}</Text>
                <Text style={styles.itemCount}>
                  ({cat.items.length} items)
                </Text>
              </View>
              <Text style={styles.expandIcon}>
                {expandedCategory === cat.category ? "▼" : "▶"}
              </Text>
            </TouchableOpacity>

            {expandedCategory === cat.category &&
              cat.items.map((item) => {
                const uPrice = formatPrice(item.user_price, item.user_price_min, item.user_price_max, item.price_type);
                const pPriceRaw = item.partner_price || 0;
                const pPriceMin = item.partner_price_min;
                const pPriceMax = item.partner_price_max;
                const pPrice = formatPrice(pPriceRaw, pPriceMin, pPriceMax, item.price_type);
                
                // Calculate simple margin display
                let marginDisplay = "₹0";
                if (item.price_type === 'range') {
                  const mMin = (item.user_price_min || 0) - (pPriceMin || 0);
                  const mMax = (item.user_price_max || 0) - (pPriceMax || 0);
                  marginDisplay = `₹${mMin.toFixed(0)} - ₹${mMax.toFixed(0)}`;
                } else {
                  const margin = item.user_price - pPriceRaw;
                  marginDisplay = `₹${margin.toFixed(0)}`;
                }

                return (
                  <View key={item.id} style={styles.itemRow}>
                    <Text style={styles.itemName}>{item.name}</Text>

                    <View style={styles.ratesContainer}>
                       <View style={styles.rateCol}>
                         <Text style={styles.rateLabel}>Your Price</Text>
                         <Text style={[styles.rateValue, { color: Colors.light.primary, fontSize: 16 }]}>{pPrice}/{item.price_type}</Text>
                       </View>
                       
                       <TouchableOpacity 
                         style={styles.editBtn}
                         onPress={() => {
                           setSelectedItem(item);
                           setNewPrice(pPriceRaw.toString());
                           setEditModalVisible(true);
                         }}
                       >
                         <Text style={styles.editBtnText}>✏️ Request Update</Text>
                       </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
          </View>
        ))
      )}

      <View style={{ height: 30 }} />

      {/* Edit Modal */}
      <Modal
        visible={editModalVisible}
        transparent
        animationType="fade"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Request Price Update</Text>
            <Text style={styles.modalText}>
              Enter your requested price for <Text style={{fontWeight: 'bold'}}>{selectedItem?.name}</Text>. 
              Admin will review and approve this.
            </Text>
            
            <View style={styles.inputContainer}>
              <Text style={styles.currencyPrefix}>₹</Text>
              <TextInput
                style={styles.priceInput}
                keyboardType="numeric"
                value={newPrice}
                onChangeText={setNewPrice}
                placeholder="0.00"
              />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={[styles.modalBtn, styles.cancelBtn]} 
                onPress={() => setEditModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modalBtn, styles.submitBtn]} 
                onPress={handleRequestPriceUpdate}
              >
                <Text style={styles.submitBtnText}>Submit Request</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
    padding: 16,
  },
  header: {
    fontSize: 22,
    fontWeight: "bold",
    color: Colors.light.text,
  },
  subheader: {
    fontSize: 14,
    color: Colors.light.gray,
    marginBottom: 20,
    marginTop: 4,
  },
  categoryCard: {
    backgroundColor: Colors.light.card,
    borderRadius: 14,
    marginBottom: 12,
    overflow: "hidden",
  },
  categoryHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
  },
  categoryLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  categoryIcon: {
    fontSize: 24,
  },
  categoryName: {
    fontSize: 16,
    fontWeight: "700",
  },
  itemCount: {
    fontSize: 13,
    color: Colors.light.gray,
  },
  expandIcon: {
    fontSize: 14,
    color: Colors.light.gray,
  },
  itemRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  itemName: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 8,
  },
  ratesContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    padding: 12,
    borderRadius: 8,
  },
  rateCol: {
    flex: 1,
  },
  rateLabel: {
    fontSize: 12,
    color: Colors.light.gray,
    marginBottom: 4,
    textTransform: "uppercase",
  },
  rateValue: {
    fontSize: 13,
    fontWeight: "700",
    color: "#374151"
  },
  emptyCard: {
    backgroundColor: Colors.light.card,
    borderRadius: 14,
    padding: 30,
    alignItems: "center",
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
  editBtn: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  editBtnText: {
    color: '#0284C7',
    fontSize: 13,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFF',
    width: '100%',
    borderRadius: 16,
    padding: 24,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#111827',
  },
  modalText: {
    fontSize: 14,
    color: '#4B5563',
    marginBottom: 20,
    lineHeight: 20,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 24,
  },
  currencyPrefix: {
    fontSize: 18,
    color: '#6B7280',
    marginRight: 8,
  },
  priceInput: {
    flex: 1,
    fontSize: 18,
    paddingVertical: 12,
    color: '#111827',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelBtn: {
    backgroundColor: '#F3F4F6',
  },
  cancelBtnText: {
    color: '#4B5563',
    fontWeight: '600',
    fontSize: 15,
  },
  submitBtn: {
    backgroundColor: Colors.light.primary,
  },
  submitBtnText: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 15,
  },
});
