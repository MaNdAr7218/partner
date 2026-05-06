import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Colors } from "../constants/theme";
import { useRouter, useLocalSearchParams } from "expo-router";
import { submitInvoice } from "../services/orderService";
import { fetchPrices } from "../services/pricingService";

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

export default function CollectionScreen() {
  const router = useRouter();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const currentOrderId = orderId || "0";

  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCat, setSelectedCat] = useState<Category | null>(null);
  const [selectedItem, setSelectedItem] = useState<PriceItem | null>(null);
  
  const [inputValue, setInputValue] = useState("");
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPrices();
  }, []);

  const loadPrices = async () => {
    try {
      const data = await fetchPrices();
      setCategories(data || []);
      if (data && data.length > 0) {
        setSelectedCat(data[0]);
        if (data[0].items.length > 0) {
          setSelectedItem(data[0].items[0]);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleCatSelect = (cat: Category) => {
    setSelectedCat(cat);
    if (cat.items.length > 0) {
      setSelectedItem(cat.items[0]);
    } else {
      setSelectedItem(null);
    }
  };

  const addItem = () => {
    if (!selectedItem) {
      Alert.alert("Error", "Please select an item");
      return;
    }
    const numVal = Number(inputValue);
    if (!inputValue || isNaN(numVal) || numVal <= 0) {
      Alert.alert("Error", "Enter a valid number");
      return;
    }

    setItems([...items, { scrap_type: selectedItem.name, weight: numVal }]);
    setInputValue("");
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const handleProceed = async () => {
    if (items.length === 0) {
      Alert.alert("Error", "Add at least one scrap item");
      return;
    }
    try {
      await submitInvoice(currentOrderId, items);
      router.push({
        pathname: "/invoice",
        params: { orderId: currentOrderId },
      } as any);
    } catch (err) {
      Alert.alert("Error", "Could not submit invoice");
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color={Colors.light.primary} />
      </View>
    );
  }

  const getPlaceholder = () => {
    if (!selectedItem) return "Value";
    if (selectedItem.price_type === 'kg') return "Enter weight (kg)";
    if (selectedItem.price_type === 'piece') return "Enter quantity (pieces)";
    if (selectedItem.price_type === 'range') return "Enter final amount (₹)";
    return "Enter value";
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace("/(tabs)");
        }
      }}>
        <Text style={styles.backBtn}>← Back</Text>
      </TouchableOpacity>

      <Text style={styles.title}>Add Scrap Items</Text>
      <Text style={styles.subtitle}>
        Order #{String(currentOrderId).slice(-4)}
      </Text>

      {/* Category Selector */}
      <View style={styles.row}>
        {categories.map((c) => (
          <TouchableOpacity
            key={c.category_id}
            style={[
              styles.categoryBtn,
              selectedCat?.category_id === c.category_id && styles.activeCategory,
            ]}
            onPress={() => handleCatSelect(c)}
          >
            <Text
              style={[
                styles.categoryText,
                selectedCat?.category_id === c.category_id && styles.activeCategoryText,
              ]}
            >
              {c.category}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Item Selector */}
      {selectedCat && selectedCat.items.length > 0 && (
        <View style={styles.row}>
          {selectedCat.items.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.itemBtn,
                selectedItem?.id === item.id && styles.activeItemBtn,
              ]}
              onPress={() => setSelectedItem(item)}
            >
              <Text
                style={[
                  styles.itemBtnText,
                  selectedItem?.id === item.id && styles.activeItemBtnText,
                ]}
              >
                {item.name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Input */}
      {selectedItem && (
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder={getPlaceholder()}
            keyboardType="numeric"
            value={inputValue}
            onChangeText={setInputValue}
          />
          <TouchableOpacity style={styles.addBtn} onPress={addItem}>
            <Text style={styles.addBtnText}>+ Add</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Added Items */}
      <FlatList
        data={items}
        keyExtractor={(_, i) => i.toString()}
        renderItem={({ item, index }) => (
          <View style={styles.itemCard}>
            <View>
              <Text style={styles.itemName}>{item.scrap_type}</Text>
              <Text style={styles.itemWeight}>{item.weight}</Text>
            </View>
            <TouchableOpacity onPress={() => removeItem(index)}>
              <Text style={styles.removeBtn}>✕</Text>
            </TouchableOpacity>
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No items added yet</Text>
        }
      />

      {/* Submit */}
      {items.length > 0 && (
        <TouchableOpacity style={styles.submitBtn} onPress={handleProceed}>
          <Text style={styles.submitBtnText}>
            Submit {items.length} item{items.length > 1 ? "s" : ""} & Get Invoice
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: Colors.light.background,
  },
  backBtn: {
    color: Colors.light.primary,
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.light.gray,
    marginBottom: 16,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 12,
    gap: 8,
  },
  categoryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#eee",
    borderRadius: 8,
  },
  activeCategory: {
    backgroundColor: Colors.light.primary,
  },
  categoryText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
  },
  activeCategoryText: {
    color: "#fff",
  },
  itemBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 16,
    backgroundColor: "#fff",
  },
  activeItemBtn: {
    backgroundColor: "#ECFDF5",
    borderColor: '#10B981',
  },
  itemBtnText: {
    fontSize: 12,
    color: "#4B5563",
  },
  activeItemBtnText: {
    color: '#10B981',
    fontWeight: "600",
  },
  inputRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
    marginTop: 8,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: 10,
    padding: 12,
    backgroundColor: "#fff",
    fontSize: 15,
  },
  addBtn: {
    backgroundColor: Colors.light.primary,
    paddingHorizontal: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtnText: {
    color: "#fff",
    fontWeight: "700",
  },
  itemCard: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 10,
    marginBottom: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  itemName: {
    fontWeight: "600",
    fontSize: 15,
  },
  itemWeight: {
    color: Colors.light.gray,
    marginTop: 2,
  },
  removeBtn: {
    color: "#EF4444",
    fontSize: 18,
    fontWeight: "bold",
    padding: 4,
  },
  emptyText: {
    textAlign: "center",
    color: Colors.light.gray,
    marginTop: 20,
    fontSize: 14,
  },
  submitBtn: {
    backgroundColor: Colors.light.primary,
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 12,
  },
  submitBtnText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
});
