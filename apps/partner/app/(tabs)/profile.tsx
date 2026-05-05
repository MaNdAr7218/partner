import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { Colors } from "../../constants/theme";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { partnerService } from "../../services/partnerService";
import { authStorage } from "../../services/authStorage";
import { Platform } from "react-native";

export default function ProfileScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      const data = await partnerService.getProfile();
      setProfile(data);
    } catch (error) {
      console.error("Failed to load profile:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadProfile();
    setRefreshing(false);
  }, [loadProfile]);

  const handleLogout = () => {
    const performLogout = async () => {
      await authStorage.clearTokens();
      if (Platform.OS === 'web') {
        window.location.href = '/login';
      } else {
        router.replace("/login" as any);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm("Are you sure you want to logout?")) {
        performLogout();
      }
    } else {
      Alert.alert("Logout", "Are you sure you want to logout?", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Logout",
          style: "destructive",
          onPress: performLogout,
        },
      ]);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color={Colors.light.primary} />
      </View>
    );
  }

  const partnerName = profile?.name || "Partner";
  const partnerPhone = profile?.phone || "";
  const initials = partnerName
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Profile Card */}
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{partnerName}</Text>
          <Text style={styles.phone}>{partnerPhone}</Text>
          <Text style={styles.status}>
            {profile?.is_available ? "🟢 Online" : "🔴 Offline"}
          </Text>
        </View>
      </View>

      {/* Details List */}
      <View style={styles.card}>
        <Row
          icon="person-outline"
          title="Personal Details"
          subtitle={partnerName}
          onPress={() => router.push("/personal-details" as any)}
        />
        <Divider />
        <Row
          icon="car-outline"
          title="Vehicle Details"
          subtitle={profile?.vehicle?.vehicle_number || "Not set"}
          onPress={() => router.push("/vehicle-details" as any)}
        />
        <Divider />
        <Row
          icon="location-outline"
          title="Godown Details"
          subtitle={profile?.godown_address || "Not set"}
          onPress={() => router.push("/godown-details" as any)}
        />
        <Divider />
        <Row
          icon="document-text-outline"
          title="Documents"
          subtitle={
            [profile?.aadhaar && "Aadhaar", profile?.pan && "PAN", profile?.license_number && "License"]
              .filter(Boolean)
              .join(", ") || "Not uploaded"
          }
          onPress={() => router.push("/documents" as any)}
        />
      </View>

      {/* Verification Documents */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Verification Documents</Text>

        <View style={styles.docRow}>
          <DocCard
            title="Aadhaar"
            value={profile?.aadhaar || "Not uploaded"}
            verified={!!profile?.aadhaar}
          />
          <DocCard
            title="PAN"
            value={profile?.pan || "Not uploaded"}
            verified={!!profile?.pan}
          />
        </View>
      </View>

      {/* Help & Support */}
      <View style={styles.card}>
        <Row icon="help-circle-outline" title="Help & Support" onPress={() => {}} />
      </View>

      {/* Logout Button */}
      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={22} color="#EF4444" />
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>

      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

/* ---------- Components ---------- */

function Row({ icon, title, subtitle, onPress }: any) {
  return (
    <TouchableOpacity style={styles.row} onPress={onPress}>
      <Ionicons name={icon} size={22} color="#555" />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle && <Text style={styles.rowSubtitle} numberOfLines={1}>{subtitle}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={20} color="#999" />
    </TouchableOpacity>
  );
}

function DocCard({ title, value, verified }: any) {
  return (
    <View style={styles.docCard}>
      <MaterialIcons
        name={verified ? "verified" : "credit-card"}
        size={22}
        color={verified ? Colors.light.primary : "#999"}
      />
      <Text style={styles.docTitle}>{title}</Text>
      <Text style={styles.docValue}>{value}</Text>
    </View>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

/* ---------- Styles ---------- */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
    padding: 16,
  },

  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.card,
    padding: 16,
    borderRadius: 14,
    marginBottom: 16,
  },

  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.light.primary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },

  avatarText: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "bold",
  },

  name: {
    fontSize: 16,
    fontWeight: "bold",
  },

  phone: {
    color: Colors.light.gray,
  },

  status: {
    fontWeight: "600",
    marginTop: 2,
    fontSize: 13,
  },

  card: {
    backgroundColor: Colors.light.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },

  sectionTitle: {
    fontWeight: "bold",
    marginBottom: 10,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
  },

  rowTitle: {
    fontWeight: "600",
  },

  rowSubtitle: {
    color: Colors.light.gray,
    fontSize: 12,
    marginTop: 2,
  },

  divider: {
    height: 1,
    backgroundColor: Colors.light.border,
    marginVertical: 2,
  },

  docRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },

  docCard: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    padding: 12,
    borderRadius: 10,
  },

  docTitle: {
    fontWeight: "600",
    marginTop: 6,
  },

  docValue: {
    color: Colors.light.gray,
    fontSize: 12,
    marginTop: 2,
  },

  // Logout
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FEE2E2",
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  logoutText: {
    color: "#EF4444",
    fontWeight: "700",
    fontSize: 16,
  },
});
