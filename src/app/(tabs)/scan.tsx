import { useT } from "@/src/store/i18n";
import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { ensureLibraryAccess } from "@/src/lib/mediaAccess";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useScanMeal, useLogMeal } from "@/src/hooks/useMeals";
import { COLORS, FONTS, RADIUS, SPACING } from "@/src/theme";
import type { ScanResult } from "@/src/types/api";

export default function Scan() {
  const t = useT();
  const router = useRouter();
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageB64, setImageB64] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);

  const scanMeal = useScanMeal();
  const logMeal = useLogMeal();

  const pick = async (fromCamera: boolean) => {
    setResult(null);
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ensureLibraryAccess();
    if (!perm.granted) {
      Alert.alert(t("b.scan.perm"), t("b.scan.permMsg"));
      return;
    }
    const r = fromCamera
      ? await ImagePicker.launchCameraAsync({
          quality: 0.6,
          base64: true,
          mediaTypes: "images",
        })
      : await ImagePicker.launchImageLibraryAsync({
          quality: 0.6,
          base64: true,
          mediaTypes: "images",
        });
    if (r.canceled || !r.assets[0]) return;
    setImageUri(r.assets[0].uri);
    setImageB64(r.assets[0].base64 || null);
  };

  const scan = () => {
    if (!imageB64) return Alert.alert(t("b.scan.pickFirst"));
    scanMeal.mutate(imageB64, {
      onSuccess: setResult,
      onError: (e: any) => Alert.alert(t("b.scan.failed"), e.message),
    });
  };

  const onLogMeal = () => {
    if (!result) return;
    logMeal.mutate(
      {
        name: result.name,
        calories: result.calories,
        protein_g: result.protein_g,
        carbs_g: result.carbs_g,
        fats_g: result.fats_g,
        meal_type: "snack",
      },
      {
        onSuccess: () => {
          Alert.alert(t("b.scan.logged"), t("b.scan.added").replace("{name}", result.name));
          setResult(null);
          setImageUri(null);
          setImageB64(null);
        },
        onError: (e: any) => Alert.alert(t("b.scan.logFailed"), e.message),
      }
    );
  };

  return (
    <SafeAreaView style={styles.container} testID="scan-screen" edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>{t("b.scan.title")}</Text>
        <Text style={styles.sub}>{t("b.scan.sub")}</Text>

        <View style={styles.preview}>
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.image} />
          ) : (
            <View style={styles.placeholder}>
              <Ionicons name="camera-outline" size={64} color={COLORS.goldMuted} />
              <Text style={styles.placeholderText}>{t("b.scan.noImage")}</Text>
            </View>
          )}
        </View>

        <View style={styles.row}>
          <TouchableOpacity
            testID="cam-btn"
            style={styles.actionBtnAlt}
            onPress={() => pick(true)}
          >
            <Ionicons name="camera" size={20} color={COLORS.goldPremium} />
            <Text style={styles.actionBtnAltText}>{t("b.scan.camera")}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="gallery-btn"
            style={styles.actionBtnAlt}
            onPress={() => pick(false)}
          >
            <Ionicons name="images" size={20} color={COLORS.goldPremium} />
            <Text style={styles.actionBtnAltText}>{t("b.scan.gallery")}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          testID="manual-log-btn"
          style={styles.manualLink}
          onPress={() => router.push("/log-meal" as any)}
        >
          <Ionicons name="create-outline" size={18} color={COLORS.goldPremium} />
          <Text style={styles.manualLinkText}>{t("b.scan.manual")}</Text>
        </TouchableOpacity>

        {imageUri && !result && (
          <TouchableOpacity
            testID="analyze-btn"
            style={styles.primary}
            onPress={scan}
            disabled={scanMeal.isPending}
          >
            {scanMeal.isPending ? (
              <ActivityIndicator color={COLORS.onAccent} />
            ) : (
              <Text style={styles.primaryText}>{t("b.scan.analyze")}</Text>
            )}
          </TouchableOpacity>
        )}

        {result && (
          <View style={styles.resultCard} testID="scan-result">
            <Text style={styles.resultName}>{result.name}</Text>
            <Text style={styles.resultPortion}>{result.portion}</Text>
            <View style={styles.macroGrid}>
              <Mac label={t("b.scan.kcal")} value={result.calories} />
              <Mac label={t("b.scan.protein")} value={`${result.protein_g}g`} />
              <Mac label={t("b.scan.carbs")} value={`${result.carbs_g}g`} />
              <Mac label={t("b.scan.fats")} value={`${result.fats_g}g`} />
            </View>
            {result.notes && <Text style={styles.notes}>💡 {result.notes}</Text>}
            <TouchableOpacity
              testID="log-meal-btn"
              style={styles.primary}
              onPress={onLogMeal}
              disabled={logMeal.isPending}
            >
              {logMeal.isPending ? (
                <ActivityIndicator color={COLORS.onAccent} />
              ) : (
                <Text style={styles.primaryText}>{t("b.scan.logThis")}</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Mac({ label, value }: { label: string; value: any }) {
  return (
    <View style={styles.macItem}>
      <Text style={styles.macLabel}>{label}</Text>
      <Text style={styles.macValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: SPACING.l, paddingBottom: 40 },
  title: { color: COLORS.textPrimary, fontSize: 28, fontWeight: "800", fontFamily: FONTS.headingBold },
  sub: { color: COLORS.textSecondary, marginTop: 4, marginBottom: 16, fontFamily: FONTS.body },
  preview: {
    aspectRatio: 1,
    borderRadius: RADIUS.xxl,
    overflow: "hidden",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  image: { width: "100%", height: "100%" },
  placeholder: { flex: 1, alignItems: "center", justifyContent: "center" },
  placeholderText: { color: COLORS.textMuted, marginTop: 12, fontFamily: FONTS.body },
  row: { flexDirection: "row", gap: 12, marginTop: 16 },
  actionBtnAlt: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.goldPremium,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  actionBtnAltText: { color: COLORS.goldPremium, fontWeight: "800", letterSpacing: 1, fontFamily: FONTS.bodyBold },
  manualLink: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 16, paddingVertical: 8 },
  manualLinkText: { color: COLORS.goldPremium, fontFamily: FONTS.bodyBold, fontSize: 14 },
  primary: {
    backgroundColor: COLORS.goldPremium,
    paddingVertical: 16,
    borderRadius: RADIUS.pill,
    alignItems: "center",
    marginTop: 16,
  },
  primaryText: { color: COLORS.onAccent, fontWeight: "800", letterSpacing: 1.5, fontFamily: FONTS.bodyBold },
  resultCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xxl,
    padding: SPACING.l,
    marginTop: 16,
    borderWidth: 1,
    borderColor: COLORS.borderAccent,
  },
  resultName: { color: COLORS.textPrimary, fontSize: 22, fontWeight: "800", textTransform:"capitalize", fontFamily: FONTS.headingBold },
  resultPortion: { color: COLORS.goldMuted, fontSize: 13, letterSpacing: 1, marginTop: 4, fontFamily: FONTS.body },
  macroGrid: { flexDirection: "row", flexWrap: "wrap", marginTop: 16, gap: 8 },
  macItem: {
    flex: 1,
    minWidth: "22%",
    backgroundColor: COLORS.surfaceElevated,
    padding: 8,
    borderRadius: RADIUS.md,
    alignItems: "center",
  },
  macLabel: { color: COLORS.textMuted, fontSize: 10, letterSpacing: 1, fontWeight: "700", fontFamily: FONTS.bodyBold },
  macValue: { color: COLORS.goldPremium, fontSize: 18, fontWeight: "800", marginTop: 4, fontFamily: FONTS.headingBold },
  notes: { color: COLORS.textSecondary, marginTop: 12, lineHeight: 20, fontFamily: FONTS.body },
});
