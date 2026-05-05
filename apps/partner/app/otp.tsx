import { View, Text, TextInput, TouchableOpacity, StyleSheet } from "react-native";
import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Theme } from "../constants/theme";
import { verifyOtp } from "../services/authService";

export default function VerifyOtp() {
  const router = useRouter();
  const { phone } = useLocalSearchParams();
  const [otp, setOtp] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleVerify = async () => {
    if (isLoading) return; // Prevent duplicate API calls
    if (!phone) {
      alert("Phone number is missing");
      return;
    }
    const cleanOtp = String(otp || "").trim();
    if (cleanOtp.length !== 4) {
      alert("OTP must be 4 digits");
      return;
    }

    setIsLoading(true);

    try {
      const res = await verifyOtp(phone as string, cleanOtp);
      if (!res.success) {
        alert(res.error || "Verification failed");
        return;
      }

      console.log("Checking partner profile completion...");
      try {
        const profileRes = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/partners/profile/`, {
          headers: {
            'Authorization': `Bearer ${res.access_token}`
          }
        });
        
        console.log("Profile verification response status:", profileRes.status);
        
        if (profileRes.status === 404 || !profileRes.ok) {
           console.log("Profile incomplete or not found, redirecting to Onboarding.");
           router.replace("/onboarding"); 
           return;
        }

        const profileData = await profileRes.json();
        console.log("Profile data:", profileData);

        // Based on user requirements: If profile is incomplete OR status is not "approved":
        if (profileData.status !== "approved" || profileData.is_incomplete) {
          console.log("Partner status is not approved or incomplete. Routing to Onboarding/Waiting.");
          if (profileData.status === "unverified" || profileData.status === "pending") {
              router.replace(profileData.status === "pending" ? "/waiting" : "/onboarding");
          } else {
              router.replace("/onboarding"); 
          }
        } else {
          console.log("Profile complete and approved! Navigating to Dashboard.");
          router.replace("/(tabs)"); // Navigate to PartnerDashboard
        }
      } catch (profileErr) {
        console.error("Error fetching partner profile. Safely routing to onboarding:", profileErr);
        router.replace("/onboarding");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Verify OTP</Text>

      <TextInput
        style={styles.input}
        keyboardType="numeric"
        maxLength={4}
        placeholder="Enter 4-digit OTP"
        value={otp}
        onChangeText={setOtp}
      />

      <TouchableOpacity 
        style={[styles.button, isLoading && { opacity: 0.7 }]} 
        onPress={handleVerify}
        disabled={isLoading}
      >
        <Text style={styles.buttonText}>
          {isLoading ? "Verifying..." : "Verify & Continue"}
        </Text>
      </TouchableOpacity>

      <Text style={styles.demo}>Demo OTP: 1234</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 24, marginBottom: 20 },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    width: "80%",
    height: 50,
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  button: {
    backgroundColor: Theme.primary,
    padding: 15,
    borderRadius: 12,
    marginTop: 20,
  },
  buttonText: { color: "white" },
  demo: { marginTop: 10, color: Theme.gray },
});

