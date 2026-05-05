import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Colors } from "../constants/theme";
import { useRouter } from "expo-router";
import { partnerService } from "../services/partnerService";

export default function VehicleDetailsScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    vehicle_type: "",
    vehicle_number: "",
    vehicle_model: "",
    rc_number: "",
  });

  useEffect(() => {
    loadVehicle();
  }, []);

  const loadVehicle = async () => {
    try {
      const data = await partnerService.getProfile();
      if (data?.vehicle) {
        setForm({
          vehicle_type: data.vehicle.vehicle_type || "",
          vehicle_number: data.vehicle.vehicle_number || "",
          vehicle_model: data.vehicle.vehicle_model || "",
          rc_number: data.vehicle.rc_number || "",
        });
      }
    } catch (error) {
      console.error("Failed to load vehicle:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await partnerService.updateVehicle(form);
      if (Platform.OS === 'web') {
        window.alert("Vehicle details updated");
        router.push("/godown-details");
      } else {
        Alert.alert("Success", "Vehicle details updated", [
          { text: "Continue", onPress: () => router.push("/godown-details") },
        ]);
      }
    } catch (error) {
      Alert.alert("Error", "Failed to update vehicle details");
    } finally {
      setSaving(false);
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
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView style={styles.container}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backBtn}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Vehicle Details</Text>
        <Text style={styles.subtitle}>Update your vehicle information</Text>

        <View style={styles.card}>
          <Text style={styles.label}>Vehicle Type</Text>
          <TextInput
            style={styles.input}
            value={form.vehicle_type}
            onChangeText={(val) => setForm({ ...form, vehicle_type: val })}
            placeholder="e.g. Pickup Truck, Tempo"
          />

          <Text style={styles.label}>Vehicle Number</Text>
          <TextInput
            style={styles.input}
            value={form.vehicle_number}
            onChangeText={(val) => setForm({ ...form, vehicle_number: val })}
            placeholder="e.g. MH12AB1234"
            autoCapitalize="characters"
          />

          <Text style={styles.label}>Vehicle Model</Text>
          <TextInput
            style={styles.input}
            value={form.vehicle_model}
            onChangeText={(val) => setForm({ ...form, vehicle_model: val })}
            placeholder="e.g. Tata Ace"
          />

          <Text style={styles.label}>RC Number</Text>
          <TextInput
            style={styles.input}
            value={form.rc_number}
            onChangeText={(val) => setForm({ ...form, rc_number: val })}
            placeholder="Enter RC number"
            autoCapitalize="characters"
          />
        </View>

        <TouchableOpacity
          style={styles.saveBtn}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveBtnText}>Save Changes</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
    padding: 16,
  },
  backBtn: {
    color: Colors.light.primary,
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.light.gray,
    marginBottom: 20,
  },
  card: {
    backgroundColor: Colors.light.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
  },
  label: {
    fontWeight: "600",
    marginBottom: 6,
    marginTop: 12,
    color: Colors.light.text,
  },
  input: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
  },
  saveBtn: {
    backgroundColor: Colors.light.primary,
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  saveBtnText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
});
