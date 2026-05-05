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
import { Colors } from "../constants/theme";
import { useRouter } from "expo-router";
import { partnerService } from "../services/partnerService";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";

export default function DocumentsScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    aadhaar: "",
    pan: "",
    license_number: "",
  });

  const [aadhaarImg, setAadhaarImg] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [panImg, setPanImg] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [licenseImg, setLicenseImg] = useState<ImagePicker.ImagePickerAsset | null>(null);

  const [existingDocs, setExistingDocs] = useState({
    aadhaar_doc: null as string | null,
    pan_doc: null as string | null,
    license_doc: null as string | null,
  });

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const data = await partnerService.getProfile();
      if (data) {
        setForm({
          aadhaar: data.aadhaar_number || data.aadhaar || "",
          pan: data.pan || "",
          license_number: data.license_number || "",
        });
        setExistingDocs({
          aadhaar_doc: data.aadhaar_doc || null,
          pan_doc: data.pan_doc || null,
          license_doc: data.license_doc || null,
        });
      }
    } catch (error) {
      console.error("Failed to load profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const pickImage = async (setFile: (asset: ImagePicker.ImagePickerAsset) => void) => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
    });

    if (!result.canceled) {
      setFile(result.assets[0]);
    }
  };

  const handleSave = async () => {
    if (!form.aadhaar || !form.pan || !form.license_number) {
        Alert.alert("Required Fields", "Please enter document numbers for Aadhaar, PAN, and License.");
        return;
    }

    if (!aadhaarImg && !existingDocs.aadhaar_doc) {
        Alert.alert("Missing Document", "Please upload Aadhaar card image.");
        return;
    }
    if (!panImg && !existingDocs.pan_doc) {
        Alert.alert("Missing Document", "Please upload PAN card image.");
        return;
    }
    if (!licenseImg && !existingDocs.license_doc) {
        Alert.alert("Missing Document", "Please upload Driving License image.");
        return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("aadhaar", form.aadhaar);
      formData.append("pan", form.pan);
      formData.append("license_number", form.license_number);

      if (aadhaarImg) {
        formData.append("aadhaar_doc", {
          uri: aadhaarImg.uri,
          name: "aadhaar.jpg",
          type: "image/jpeg",
        } as any);
      }
      if (panImg) {
        formData.append("pan_doc", {
          uri: panImg.uri,
          name: "pan.jpg",
          type: "image/jpeg",
        } as any);
      }
      if (licenseImg) {
        formData.append("license_doc", {
          uri: licenseImg.uri,
          name: "license.jpg",
          type: "image/jpeg",
        } as any);
      }

      await partnerService.uploadDocuments(formData);
      if (Platform.OS === 'web') {
        window.alert("Documents updated");
        router.push("/vehicle-details");
      } else {
        Alert.alert("Success", "Documents updated", [
          { text: "Continue", onPress: () => router.push("/vehicle-details") },
        ]);
      }
    } catch (error: any) {
      Alert.alert("Error", error.message || "Failed to update documents");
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

        <Text style={styles.title}>Documents</Text>
        <Text style={styles.subtitle}>
          Upload your verification documents
        </Text>

        {/* Aadhaar */}
        <View style={styles.docCard}>
          <View style={styles.docHeader}>
            <Ionicons name="card-outline" size={24} color={form.aadhaar ? Colors.light.primary : "#999"} />
            <Text style={styles.docTitle}>Aadhaar Card</Text>
            {(aadhaarImg || existingDocs.aadhaar_doc) && form.aadhaar ? (
              <View style={styles.verifiedBadge}>
                <Text style={styles.verifiedText}>✓</Text>
              </View>
            ) : null}
          </View>
          <TextInput
            style={styles.input}
            value={form.aadhaar}
            onChangeText={(val) => setForm({ ...form, aadhaar: val })}
            placeholder="Enter Aadhaar number"
            keyboardType="number-pad"
            maxLength={14}
          />
          <TouchableOpacity style={styles.uploadBtn} onPress={() => pickImage(setAadhaarImg)}>
            {aadhaarImg ? (
              <Image source={{ uri: aadhaarImg.uri }} style={styles.preview} />
            ) : existingDocs.aadhaar_doc ? (
              <Image source={{ uri: existingDocs.aadhaar_doc }} style={styles.preview} />
            ) : (
              <Text style={styles.uploadText}>Upload Aadhaar Image</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* PAN */}
        <View style={styles.docCard}>
          <View style={styles.docHeader}>
            <Ionicons name="document-outline" size={24} color={form.pan ? Colors.light.primary : "#999"} />
            <Text style={styles.docTitle}>PAN Card</Text>
            {(panImg || existingDocs.pan_doc) && form.pan ? (
              <View style={styles.verifiedBadge}>
                <Text style={styles.verifiedText}>✓</Text>
              </View>
            ) : null}
          </View>
          <TextInput
            style={styles.input}
            value={form.pan}
            onChangeText={(val) => setForm({ ...form, pan: val.toUpperCase() })}
            placeholder="Enter PAN number"
            autoCapitalize="characters"
            maxLength={10}
          />
          <TouchableOpacity style={styles.uploadBtn} onPress={() => pickImage(setPanImg)}>
            {panImg ? (
              <Image source={{ uri: panImg.uri }} style={styles.preview} />
            ) : existingDocs.pan_doc ? (
              <Image source={{ uri: existingDocs.pan_doc }} style={styles.preview} />
            ) : (
              <Text style={styles.uploadText}>Upload PAN Image</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* License */}
        <View style={styles.docCard}>
          <View style={styles.docHeader}>
            <Ionicons name="car-outline" size={24} color={form.license_number ? Colors.light.primary : "#999"} />
            <Text style={styles.docTitle}>Driving License</Text>
            {(licenseImg || existingDocs.license_doc) && form.license_number ? (
              <View style={styles.verifiedBadge}>
                <Text style={styles.verifiedText}>✓</Text>
              </View>
            ) : null}
          </View>
          <TextInput
            style={styles.input}
            value={form.license_number}
            onChangeText={(val) => setForm({ ...form, license_number: val.toUpperCase() })}
            placeholder="Enter License number"
            autoCapitalize="characters"
          />
          <TouchableOpacity style={styles.uploadBtn} onPress={() => pickImage(setLicenseImg)}>
            {licenseImg ? (
              <Image source={{ uri: licenseImg.uri }} style={styles.preview} />
            ) : existingDocs.license_doc ? (
              <Image source={{ uri: existingDocs.license_doc }} style={styles.preview} />
            ) : (
              <Text style={styles.uploadText}>Upload License Image</Text>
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
            <Text style={styles.saveBtnText}>Save Documents</Text>
          )}
        </TouchableOpacity>

        <View style={{ height: 40 }} />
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
  docCard: {
    backgroundColor: Colors.light.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
  },
  docHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  docTitle: {
    fontSize: 16,
    fontWeight: "600",
    flex: 1,
  },
  verifiedBadge: {
    backgroundColor: "#ECFDF5",
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  verifiedText: {
    color: Colors.light.primary,
    fontWeight: "bold",
    fontSize: 14,
  },
  input: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
    marginBottom: 10,
  },
  uploadBtn: {
    borderWidth: 1,
    borderColor: Colors.light.primary,
    borderStyle: 'dashed',
    borderRadius: 8,
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    backgroundColor: '#f8f9fa',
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
  saveBtn: {
    backgroundColor: Colors.light.primary,
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 8,
  },
  saveBtnText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
});
