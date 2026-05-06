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
  Image,
} from "react-native";
import { useRouter } from "expo-router";
import { Colors } from "../constants/theme";
import { partnerService } from "../services/partnerService";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";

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
  const [vehicleImg, setVehicleImg] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [existingImg, setExistingImg] = useState<string | null>(null);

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
        setExistingImg(data.vehicle.vehicle_image || null);
      }
    } catch (error) {
      console.error("Failed to load vehicle:", error);
    } finally {
      setLoading(false);
    }
  };

  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
    });
    if (!result.canceled) {
      setVehicleImg(result.assets[0]);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("vehicle_type", form.vehicle_type);
      formData.append("vehicle_number", form.vehicle_number);
      formData.append("vehicle_model", form.vehicle_model);
      formData.append("rc_number", form.rc_number);

      if (vehicleImg) {
        formData.append("vehicle_image", {
          uri: vehicleImg.uri,
          name: "vehicle.jpg",
          type: "image/jpeg",
        } as any);
      }

      // Update service call to handle FormData
      await partnerService.updateVehicle(formData);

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

          <Text style={[styles.label, { marginTop: 20 }]}>Vehicle Image (Optional)</Text>
          <TouchableOpacity style={styles.uploadBtn} onPress={pickImage}>
            {vehicleImg ? (
              <Image source={{ uri: vehicleImg.uri }} style={styles.preview} />
            ) : existingImg ? (
              <Image source={{ uri: existingImg }} style={styles.preview} />
            ) : (
              <View style={styles.uploadPlaceholder}>
                <Ionicons name="camera-outline" size={32} color={Colors.light.primary} />
                <Text style={styles.uploadText}>Upload Image</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.saveBtn}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveBtnText}>Save & Continue</Text>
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
  uploadBtn: {
    borderWidth: 1,
    borderColor: Colors.light.primary,
    borderStyle: 'dashed',
    borderRadius: 12,
    height: 150,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    backgroundColor: '#f8f9fa',
    marginTop: 8,
  },
  uploadPlaceholder: {
    alignItems: 'center',
    gap: 8,
  },
  uploadText: {
    color: Colors.light.primary,
    fontSize: 14,
    fontWeight: '500',
  },
  preview: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
});
