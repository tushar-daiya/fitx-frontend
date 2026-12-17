import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useAuthStore } from "@/src/store/auth";
import { COLORS, RADIUS, SPACING, FONTS } from "@/src/theme";
import { Logo } from "@/src/Logo";
import { AuthVideoBackground } from "@/src/AuthVideoBackground";
import { PhoneField, defaultCountry, toE164 } from "@/src/PhoneField";
import { useT } from "@/src/store/i18n";

export default function Login() {
  const router = useRouter();
  const t = useT();
  const { login } = useAuthStore();
  const [email, setEmail] = useState("");
  const [mode, setMode] = useState<"email" | "phone">("email");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState(defaultCountry());
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const onLogin = async () => {
    const identifier = mode === "email" ? email.trim() : phone ? toE164(country, phone) : "";
    if (!identifier || !password) return Alert.alert(t("a.required"), t("a.login.enterBoth"));
    setBusy(true);
    try {
      const result = await login(identifier, password);
      if (result?.phoneVerificationRequired) {
        if (result.phone) {
          router.replace({
            pathname: "/verify-otp",
            params: { phone: result.phone, purpose: "phone_verify" },
          });
        } else {
          router.replace("/verify-phone");
        }
        return;
      }
      router.replace("/");
    } catch (e: any) {
      Alert.alert(t("a.login.failed"), e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthVideoBackground>
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <Logo size={112} style={styles.logoImg} />
            <Text style={styles.brand}>FitX</Text>
            <Text style={styles.tag}>{t("a.tagline")}</Text>

            <View style={styles.card}>
              <Text style={styles.heading}>{t("a.login.welcome")}</Text>
              <Text style={styles.sub}>{t("a.login.sub")}</Text>

              <View style={styles.modeRow}>
                {(["email", "phone"] as const).map((m) => (
                  <TouchableOpacity
                    key={m}
                    testID={`login-mode-${m}`}
                    onPress={() => setMode(m)}
                    style={[styles.modeBtn, mode === m && styles.modeBtnActive]}
                  >
                    <Text style={[styles.modeText, mode === m && styles.modeTextActive]}>
                      {m === "email" ? t("a.signup.email") : t("a.login.tabPhone")}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              {mode === "email" ? (
                <TextInput
                  testID="login-email"
                  placeholder={t("a.signup.email")}
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                  style={styles.input}
                />
              ) : (
                <PhoneField testID="login-phone" country={country} onCountry={setCountry} value={phone} onChange={setPhone} />
              )}
              <TextInput
                testID="login-password"
                placeholder={t("a.password")}
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                style={styles.input}
              />

              <TouchableOpacity
                testID="go-forgot-password"
                onPress={() => router.push("/forgot-password")}
                style={{ alignItems: "flex-end", marginBottom: SPACING.s }}
              >
                <Text style={styles.linkText}>{t("a.login.forgot")}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                testID="login-submit"
                style={styles.primaryBtn}
                onPress={onLogin}
                disabled={busy}
              >
                {busy ? (
                  <ActivityIndicator color={COLORS.onAccent} />
                ) : (
                  <Text style={styles.primaryBtnText}>{t("a.login.signin")}</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                testID="go-signup"
                onPress={() => router.push("/signup")}
                style={{ marginTop: 18, alignItems: "center" }}
              >
                <Text style={styles.linkText}>
                  {t("a.login.newHere")} <Text style={{ color: COLORS.goldPremium }}>{t("a.login.create")}</Text>
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AuthVideoBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "transparent" },
  scroll: { flexGrow: 1, padding: SPACING.l, justifyContent: "center" },
  logoImg: { alignSelf: "center", marginBottom: 8 },
  brand: {
    color: COLORS.goldPremium,
    fontFamily: FONTS.headingBold,
    fontSize: 60,
    letterSpacing: 3,
    textAlign: "center",
  },
  tag: {
    color: COLORS.textSecondary,
    fontFamily: FONTS.body,
    fontSize: 13,
    letterSpacing: 2,
    textAlign: "center",
    marginBottom: SPACING.xl,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xxl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.l,
  },
  heading: { color: COLORS.textPrimary, fontFamily: FONTS.headingSemiBold, fontSize: 28 },
  sub: { color: COLORS.textSecondary, fontFamily: FONTS.body, marginTop: 4, marginBottom: SPACING.l },
  input: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: COLORS.textPrimary,
    fontFamily: FONTS.body,
    fontSize: 16,
    marginBottom: SPACING.m,
  },
  modeRow: { flexDirection: "row", marginBottom: SPACING.s, gap: 8 },
  modeBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceElevated,
  },
  modeBtnActive: { borderColor: COLORS.goldPremium },
  modeText: { color: COLORS.textMuted, fontFamily: FONTS.bodyBold, fontSize: 14 },
  modeTextActive: { color: COLORS.goldPremium },
  primaryBtn: {
    backgroundColor: COLORS.goldPremium,
    borderRadius: RADIUS.pill,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: SPACING.s,
  },
  primaryBtnText: { color: COLORS.onAccent, fontFamily: FONTS.bodyBold, letterSpacing: 1.5 },
  linkText: { color: COLORS.textSecondary, fontFamily: FONTS.body, fontSize: 14 },
});
