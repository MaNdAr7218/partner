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

export default function GodownDetailsScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [godownAddress, setGodownAddress] = useState("");

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const data = await partnerService.getProfile();
      if (data) {
        setGodownAddress(data.godown_address || "");
      }
    } catch (error) {
      console.error("Failed to load profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await partnerService.updateProfile({ godown_address: godownAddress });
      
      // Final submission to change status to pending
      const formData = new FormData();
      await partnerService.submitDocs(formData);

      if (Platform.OS === 'web') {
        window.alert("Application submitted successfully!");
        router.replace("/waiting");
      } else {
        Alert.alert("Success", "Application submitted successfully!", [
          { text: "OK", onPress: () => router.replace("/waiting") },
        ]);
      }
    } catch (error) {
      Alert.alert("Error", "Failed to update godown details");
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

        <Text style={styles.title}>Godown Details</Text>
        <Text style={styles.subtitle}>Set up your godown information for pickups</Text>

        <View style={styles.card}>
          <Text style={styles.label}>Godown Address</Text>
          <TextInput
            style={[styles.input, { height: 120, textAlignVertical: "top" }]}
            value={godownAddress}
            onChangeText={setGodownAddress}
            placeholder="Enter your godown full address (e.g. 123, Industrial Area, City)"
            multiline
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
            <Text style={styles.saveBtnText}>Submit Application</Text>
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
    marginTop: 4,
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
