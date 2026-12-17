import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Modal, Platform } from "react-native";
import { useRouter, useSegments } from "expo-router";
import { useSubscriptionPlans, useSubscriptionStatus } from "@/src/hooks/useSubscription";
import { useAuthStore } from "@/src/store/auth";
import { useT } from "@/src/store/i18n";
import { COLORS, RADIUS, SPACING, FONTS } from "@/src/theme";
import { Logo } from "@/src/Logo";

export function PaywallGuard({ children }: { children: React.ReactNode }) {
  const { user } = useAuthStore();
  const router = useRouter();
  const t = useT();
  const segments = useSegments();
  const { data: status, refetch } = useSubscriptionStatus(!!user);
  const { data: plans } = useSubscriptionPlans();

  // Note: the `trial_ended` analytics event is emitted server-side (see the
  // backend trial sweep) so it fires even for users who never reopen the app.

  const isAdmin = user?.role === "admin";
  // Screens where the paywall must not appear: plan/checkout, auth, and the
  // post-onboarding trial screen (where the user opts into their free trial).
  const onSubscription =
    segments.includes("subscription" as never) ||
    segments.includes("login" as never) ||
    segments.includes("start-trial" as never);

  // Don't gate users who are still in the signup / onboarding flow — they
  // haven't reached the point of choosing a plan yet. The paywall only applies
  // once onboarding is complete and they've entered the app.
  const blocked =
    !!user &&
    !!user.onboarded &&
    !isAdmin &&
    !!status &&
    status.needs_payment === true &&
    !onSubscription;

  // The user reaches this paywall either because their trial/plan expired, or
  // because they never opted into a plan after onboarding. Adapt the copy so we
  // don't tell someone their trial ended when they never started one.
  const hadTrial = !!status?.history.some((h) => h.plan === "trial");
  const trialPlan = plans?.find((p) => p.is_trial || p.id === "trial");
  const trialDays = trialPlan?.days ?? 7;
  // Highlight the popular paid plan (else 3m, else cheapest paid) in the note.
  const paid = (plans ?? []).filter((p) => !(p.is_trial || p.id === "trial"));
  const featured =
    paid.find((p) => p.popular) ?? paid.find((p) => p.id === "3m") ?? paid[0];
  const months = featured ? Math.round(featured.days / 30) : 0;
  const abroad = !!user?.phone && !user.phone.startsWith("+91") && featured?.price_usd != null;
  const featuredNote = featured
    ? t(abroad ? "c.pw.featured_usd" : "c.pw.featured").replace("{price}", String(abroad ? featured.price_usd : featured.price)).replace("{period}", months === 1 ? t("c.pw.1month") : t("c.pw.months").replace("{n}", String(months)))
    : t("c.pw.upi");
  const hadAnyPlan = hadTrial || (status?.history.length ?? 0) > 0;
  // iPhone: no buying or pointing to purchases from inside the app (App Store rules).
  // The user can start the free trial if eligible, otherwise just re-check their account.
  const isIos = Platform.OS === "ios";
  const iosCanTrial = isIos && !!trialPlan && !hadAnyPlan;

  return (
    <>
      {children}
      <Modal visible={blocked} animationType="fade" transparent>
        <View style={styles.overlay}>
          <View style={styles.card}>
            <Logo size={104} style={styles.logo} />
            <Text style={styles.title}>
              {hadTrial ? t("c.pw.trial_expired") : hadAnyPlan ? t("c.pw.plan_expired") : t("c.pw.unlock")}
            </Text>
            <Text style={styles.body}>
              {isIos
                ? hadTrial
                  ? t("c.pw.ios_body_trial").replace("{n}", String(trialDays))
                  : hadAnyPlan
                  ? t("c.pw.ios_body_plan")
                  : trialPlan
                  ? t("c.pw.ios_body_start").replace("{n}", String(trialDays))
                  : t("c.pw.ios_body_pick")
                : hadTrial
                ? t("c.pw.body_trial").replace("{n}", String(trialDays))
                : hadAnyPlan
                ? t("c.pw.body_plan")
                : trialPlan
                ? t("c.pw.body_start").replace("{n}", String(trialDays))
                : t("c.pw.body_pick")}
            </Text>
            <TouchableOpacity
              testID="paywall-cta"
              style={styles.cta}
              onPress={() => (isIos && !iosCanTrial ? refetch() : router.replace("/subscription" as any))}
            >
              <Text style={styles.ctaText}>
                {isIos && !iosCanTrial ? t("c.pw.ios_recheck") : hadAnyPlan ? t("c.pw.choose") : t("c.pw.get_started")}
              </Text>
            </TouchableOpacity>
            {!isIos && (
              <Text style={styles.note}>
                {hadAnyPlan
                  ? featuredNote
                  : trialPlan
                  ? t("c.pw.note_trial").replace("{n}", String(trialDays))
                  : featuredNote}
              </Text>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
    alignItems: "center",
    justifyContent: "center",
    padding: SPACING.l,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xxl,
    padding: SPACING.l,
    borderWidth: 1,
    borderColor: COLORS.goldPremium,
    width: "100%",
    maxWidth: 400,
    alignItems: "center",
  },
  logo: { marginBottom: 16 },
  title: { color: COLORS.goldPremium, fontFamily: FONTS.headingBold, fontSize: 30, letterSpacing: 0.5 },
  body: {
    color: COLORS.textSecondary,
    fontFamily: FONTS.body,
    textAlign: "center",
    marginTop: 12,
    marginBottom: 22,
    lineHeight: 22,
    fontSize: 14,
  },
  cta: {
    backgroundColor: COLORS.goldPremium,
    borderRadius: RADIUS.pill,
    paddingVertical: 16,
    paddingHorizontal: 32,
    width: "100%",
    alignItems: "center",
  },
  ctaText: { color: COLORS.onAccent, fontFamily: FONTS.bodyBold, letterSpacing: 1.5, fontSize: 14 },
  note: { color: COLORS.textMuted, fontFamily: FONTS.body, fontSize: 12, marginTop: 14, textAlign: "center" },
});
