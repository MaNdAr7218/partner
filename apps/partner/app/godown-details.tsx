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

export default function GodownDetailsScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [godownAddress, setGodownAddress] = useState("");
  const [godownImg, setGodownImg] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [existingImg, setExistingImg] = useState<string | null>(null);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const data = await partnerService.getProfile();
      if (data) {
        setGodownAddress(data.godown_address || "");
        setExistingImg(data.godown_image || null);
      }
    } catch (error) {
      console.error("Failed to load profile:", error);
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
      setGodownImg(result.assets[0]);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("godown_address", godownAddress);
      
      if (godownImg) {
        formData.append("godown_image", {
          uri: godownImg.uri,
          name: "godown.jpg",
          type: "image/jpeg",
        } as any);
      }

      await partnerService.updateProfile(formData);
      
      // Final submission to change status to pending
      const finalFormData = new FormData();
      finalFormData.append("status", "pending"); // Prevents empty FormData crash in React Native fetch
      await partnerService.submitDocs(finalFormData);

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
            style={[styles.input, { height: 100, textAlignVertical: "top" }]}
            value={godownAddress}
            onChangeText={setGodownAddress}
            placeholder="Enter your godown full address (e.g. 123, Industrial Area, City)"
            multiline
          />

          <Text style={[styles.label, { marginTop: 20 }]}>Godown Image (Optional)</Text>
          <TouchableOpacity style={styles.uploadBtn} onPress={pickImage}>
            {godownImg ? (
              <Image source={{ uri: godownImg.uri }} style={styles.preview} />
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
