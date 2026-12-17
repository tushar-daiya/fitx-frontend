import { COUNTRIES, type Country } from "@/src/lib/countries";
import { useT } from "@/src/store/i18n";
import { COLORS, FONTS, RADIUS, SPACING } from "@/src/theme";
import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const byIso = (iso?: string) => COUNTRIES.find((c) => c.iso === iso);
export const INDIA = COUNTRIES[0];

/** The device's region (from its locale) if we support it, otherwise India. */
export function defaultCountry(): Country {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale; // e.g. "en-US"
    const region = locale.split("-").pop()?.toUpperCase();
    return byIso(region) ?? INDIA;
  } catch {
    return INDIA;
  }
}

/** "+<country code><national digits>"; drops the local trunk prefix zeros people type. */
export function toE164(country: Country, national: string): string {
  return `+${country.dial}${national.replace(/\D/g, "").replace(/^0+/, "")}`;
}

type Props = {
  country: Country;
  onCountry: (c: Country) => void;
  value: string;
  onChange: (digits: string) => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  inputStyle?: any;
};

export function PhoneField({ country, onCountry, value, onChange, testID, style, inputStyle }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  const list = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/^\+/, "");
    if (!s) return COUNTRIES;
    return COUNTRIES.filter((c) => c.name.toLowerCase().includes(s) || c.dial.startsWith(s) || c.iso.toLowerCase() === s);
  }, [q]);

  return (
    <View style={[styles.row, style]}>
      <TouchableOpacity testID={testID ? `${testID}-country` : undefined} style={styles.prefix} onPress={() => setOpen(true)}>
        <Text style={styles.flag}>{country.flag}</Text>
        <Text style={styles.prefixText}>+{country.dial}</Text>
        <Ionicons name="chevron-down" size={14} color={COLORS.textMuted} />
      </TouchableOpacity>
      <TextInput
        testID={testID}
        placeholder={t("a.phoneHint")}
        placeholderTextColor={COLORS.textMuted}
        keyboardType="number-pad"
        maxLength={15}
        value={value}
        onChangeText={(v) => onChange(v.replace(/[^0-9]/g, ""))}
        style={[styles.input, inputStyle]}
      />

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={styles.modal} edges={["top", "bottom"]}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{t("a.country.select")}</Text>
            <TouchableOpacity onPress={() => setOpen(false)} hitSlop={12}>
              <Ionicons name="close" size={26} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>
          <TextInput
            testID="country-search"
            placeholder={t("a.country.search")}
            placeholderTextColor={COLORS.textMuted}
            value={q}
            onChangeText={setQ}
            autoCorrect={false}
            style={styles.search}
          />
          <FlatList
            data={list}
            keyExtractor={(c) => c.iso}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <TouchableOpacity
                testID={`country-${item.iso}`}
                style={styles.item}
                onPress={() => {
                  onCountry(item);
                  setOpen(false);
                  setQ("");
                }}
              >
                <Text style={styles.flag}>{item.flag}</Text>
                <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.itemDial}>+{item.dial}</Text>
                {item.iso === country.iso && <Ionicons name="checkmark" size={18} color={COLORS.goldPremium} />}
              </TouchableOpacity>
            )}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", marginBottom: SPACING.m },
  prefix: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    marginRight: 8,
  },
  flag: { fontSize: 20 },
  prefixText: { color: COLORS.textPrimary, fontFamily: FONTS.bodyBold, fontSize: 16 },
  input: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: COLORS.textPrimary,
    fontFamily: FONTS.body,
    fontSize: 16,
  },
  modal: { flex: 1, backgroundColor: COLORS.bg, paddingHorizontal: SPACING.l },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: SPACING.m },
  modalTitle: { color: COLORS.textPrimary, fontFamily: FONTS.headingBold, fontSize: 22 },
  search: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: COLORS.textPrimary,
    fontFamily: FONTS.body,
    fontSize: 16,
    marginBottom: SPACING.s,
  },
  item: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  itemName: { flex: 1, color: COLORS.textPrimary, fontFamily: FONTS.body, fontSize: 16 },
  itemDial: { color: COLORS.textMuted, fontFamily: FONTS.body, fontSize: 15 },
});
