import React, { useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

type Tab = 'explore' | 'metro' | 'rail' | 'privacy';

const TRUST_LEGEND = [
  { label: 'VERIFIED_LIVE_GPS', text: 'Verified live GPS device feed', live: true },
  { label: 'OFFICIAL_API', text: 'Official operator/authority API', live: true },
  { label: 'OPERATOR_REPORTED', text: 'Operator-reported dispatch feed', live: true },
  { label: 'THIRD_PARTY_CROWDSOURCED', text: 'Third-party crowdsourced (display-only)', live: true },
  { label: 'SCHEDULED', text: 'Scheduled timetable (never shown as live)', live: false },
  { label: 'PREDICTED', text: 'Model ETA prediction (never shown as live)', live: false },
  { label: 'DATA_UNAVAILABLE', text: 'Expired or unavailable (position hidden)', live: false },
] as const;

export default function App() {
  const [tab, setTab] = useState<Tab>('explore');
  const [pushConsent, setPushConsent] = useState(false);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.pinBadge}>
            <Text style={styles.pinGlyph}>ET</Text>
          </View>
          <View>
            <Text style={styles.brand}>
              Easy<Text style={styles.brandBold}>Track</Text>
              <Text style={styles.brandAccent}>Now</Text>
            </Text>
            <Text style={styles.tagline}>ANYTIME · ANYWHERE</Text>
          </View>
        </View>
        <View style={styles.nativePill}>
          <Text style={styles.nativePillText}>NATIVE · NO WEBVIEW</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {tab === 'explore' && (
          <View>
            <View style={styles.heroCard}>
              <Text style={styles.heroEyebrow}>GLOBAL MOBILITY COMMAND</Text>
              <Text style={styles.heroTitle}>Track Anything. Anytime. Anywhere.</Text>
              <Text style={styles.heroCopy}>
                Every position and arrival time carries an honest Trust Contract badge. Scheduled
                and predicted items are never shown as live.
              </Text>
            </View>

            <Text style={styles.sectionTitle}>Trust Contract (7 Labels)</Text>
            {TRUST_LEGEND.map((item) => (
              <View key={item.label} style={styles.card}>
                <Text style={item.live ? styles.badgeLive : styles.badgeStatic}>
                  {item.label}
                </Text>
                <Text style={styles.cardText}>{item.text}</Text>
              </View>
            ))}
          </View>
        )}

        {tab === 'metro' && (
          <View style={[styles.card, styles.accentMetro]}>
            <Text style={styles.badgeStatic}>ACTIVE SSR · SCHEDULED</Text>
            <Text style={styles.heading}>Metro Planner (Native)</Text>
            <Text style={styles.copy}>
              Connects to /v1/metro endpoints. Nearby station lookup requests foreground
              single-shot location only on tap and never uploads coordinates.
            </Text>
          </View>
        )}

        {tab === 'rail' && (
          <View style={[styles.card, styles.accentRail]}>
            <Text style={styles.badgeLive}>THIRD_PARTY_CROWDSOURCED · DISPLAY-ONLY</Text>
            <Text style={styles.heading}>Railways Status (Native)</Text>
            <Text style={styles.copy}>
              Connects to /v1/rail endpoints with THIRD_PARTY_CROWDSOURCED or SCHEDULED
              labels. No PNR, seat availability, fares, or booking inside this screen.
            </Text>
          </View>
        )}

        {tab === 'privacy' && (
          <View style={[styles.card, styles.accentPrivacy]}>
            <Text style={styles.badgeLive}>DPDP COMPLIANT · ON-DEVICE DEFAULT</Text>
            <Text style={styles.heading}>Security &amp; DPDP Privacy</Text>
            <Text style={styles.copy}>
              Tokens are stored via OS keychain/keystore (expo-secure-store), never
              AsyncStorage. Background location is blocked at manifest level.
            </Text>
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: pushConsent }}
              onPress={() => setPushConsent((v) => !v)}
              style={pushConsent ? styles.buttonActive : styles.button}
            >
              <Text style={styles.buttonText}>
                {pushConsent ? 'Push alerts consent: ON' : 'Push alerts consent: OFF'}
              </Text>
            </Pressable>
          </View>
        )}
      </ScrollView>

      <View style={styles.tabBar}>
        {(['explore', 'metro', 'rail', 'privacy'] as const).map((t) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            style={[styles.tabItem, tab === t && styles.tabItemActive]}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t.toUpperCase()}
            </Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F6F9' },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pinBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinGlyph: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  brand: { fontSize: 19, fontWeight: '400', color: '#E2E8F0' },
  brandBold: { fontWeight: '800', color: '#FFFFFF' },
  brandAccent: { fontWeight: '700', color: '#2DD4BF' },
  tagline: { fontSize: 9, fontWeight: '700', letterSpacing: 1.6, color: '#94A3B8', marginTop: 1 },
  nativePill: {
    backgroundColor: 'rgba(45, 212, 191, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.45)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  nativePillText: { fontSize: 10, fontWeight: '800', color: '#CCFBF1' },
  content: { padding: 16, gap: 12 },
  heroCard: {
    backgroundColor: '#1E3A8A',
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
  },
  heroEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.4, color: '#99F6E4', marginBottom: 6 },
  heroTitle: { fontSize: 20, fontWeight: '800', color: '#FFFFFF', marginBottom: 6 },
  heroCopy: { fontSize: 13, color: '#E2E8F0', lineHeight: 19 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A', marginBottom: 8 },
  heading: { fontSize: 18, fontWeight: '800', color: '#0F172A', marginBottom: 6 },
  copy: { fontSize: 14, color: '#334155', lineHeight: 20, marginBottom: 10 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  accentMetro: { borderTopWidth: 4, borderTopColor: '#4F46E5' },
  accentRail: { borderTopWidth: 4, borderTopColor: '#0D9488' },
  accentPrivacy: { borderTopWidth: 4, borderTopColor: '#1D4ED8' },
  badgeLive: { fontSize: 11, fontWeight: '800', color: '#065F46', marginBottom: 4 },
  badgeStatic: { fontSize: 11, fontWeight: '800', color: '#475569', marginBottom: 4 },
  cardText: { fontSize: 14, color: '#1E293B' },
  button: { backgroundColor: '#0F172A', padding: 13, borderRadius: 10, alignItems: 'center', marginTop: 8 },
  buttonActive: { backgroundColor: '#0D9488', padding: 13, borderRadius: 10, alignItems: 'center', marginTop: 8 },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  tabBar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  tabItem: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabItemActive: { borderTopWidth: 3, borderTopColor: '#0D9488' },
  tabText: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  tabTextActive: { color: '#0F172A' },
});
