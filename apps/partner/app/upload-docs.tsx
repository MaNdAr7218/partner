import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, Image, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { authStorage } from '../services/authStorage';
import { Theme } from '../constants/theme';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.121.69.138:8000';


export default function UploadDocs() {
  const router = useRouter();
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [aadhaarImg, setAadhaarImg] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [licenseImg, setLicenseImg] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  const handleSubmit = async () => {
    if (!aadhaarImg || !licenseImg || !vehicleNumber) {
      alert("Please provide all required documents and vehicle number");
      return;
    }

    setIsSubmitting(true);
    try {
      const token = await authStorage.getAccessToken();
      const formData = new FormData();

      formData.append('vehicle_number', vehicleNumber);
      
      formData.append('aadhaar', {
        uri: aadhaarImg.uri,
        name: 'aadhaar.jpg',
        type: 'image/jpeg',
      } as any);

      formData.append('license', {
        uri: licenseImg.uri,
        name: 'license.jpg',
        type: 'image/jpeg',
      } as any);

      const res = await fetch(`${BASE_URL}/api/partners/submit-docs/`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json',
        },
        body: formData,
      });

      if (res.ok) {
        router.replace('/waiting' as any);
      } else {
        const errorData = await res.json().catch(() => ({}));
        alert(errorData.error || "Failed to submit documents");
      }
    } catch (e) {
      console.error(e);
      alert("Network error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Submit Verification Documents</Text>

      <Text style={styles.label}>Vehicle Number</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. MH 04 AB 1234"
        value={vehicleNumber}
        onChangeText={setVehicleNumber}
      />

      <Text style={styles.label}>Aadhaar Card Photo</Text>
      <TouchableOpacity style={styles.uploadBtn} onPress={() => pickImage(setAadhaarImg)}>
        {aadhaarImg ? (
          <Image source={{ uri: aadhaarImg.uri }} style={styles.preview} />
        ) : (
          <Text style={styles.uploadText}>Select Image</Text>
        )}
      </TouchableOpacity>

      <Text style={styles.label}>Driving License Photo</Text>
      <TouchableOpacity style={styles.uploadBtn} onPress={() => pickImage(setLicenseImg)}>
        {licenseImg ? (
          <Image source={{ uri: licenseImg.uri }} style={styles.preview} />
        ) : (
          <Text style={styles.uploadText}>Select Image</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity 
        style={[styles.submitBtn, isSubmitting && styles.disabledBtn]} 
        onPress={handleSubmit}
        disabled={isSubmitting}
      >
        {isSubmitting ? (
          <ActivityIndicator color="white" />
        ) : (
          <Text style={styles.submitBtnText}>Submit for Verification</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    flexGrow: 1,
    backgroundColor: '#fff',
    paddingTop: 60,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 24,
    color: '#333',
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    color: '#444',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    marginBottom: 20,
    fontSize: 16,
  },
  uploadBtn: {
    borderWidth: 1,
    borderColor: Theme.primary,
    borderStyle: 'dashed',
    borderRadius: 8,
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    overflow: 'hidden',
    backgroundColor: '#f8f9fa',
  },
  uploadText: {
    color: Theme.primary,
    fontSize: 16,
    fontWeight: '500',
  },
  preview: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  submitBtn: {
    backgroundColor: Theme.primary,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  disabledBtn: {
    opacity: 0.7,
  },
  submitBtnText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
});
