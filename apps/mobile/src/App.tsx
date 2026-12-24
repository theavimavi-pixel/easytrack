import React, { useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

type Tab = 'home' | 'metro' | 'rail' | 'privacy';

const TRUST_LEGEND = [
  { label: 'VERIFIED_LIVE_GPS', text: 'Verified live GPS device feed', live: true },
  { label: 'OFFICIAL_API', text: 'Official operator/authority API', live: true },
  { label: 'OPERATOR_REPORTED', text: 'Operator-reported feed', live: true },
  { label: 'THIRD_PARTY_CROWDSOURCED', text: 'Third-party crowdsourced (display-only)', live: true },
  { label: 'SCHEDULED', text: 'Scheduled timetable (not live)', live: false },
  { label: 'PREDICTED', text: 'Model prediction (not live)', live: false },
  { label: 'DATA_UNAVAILABLE', text: 'Data unavailable (position hidden)', live: false },
] as const;

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [pushConsent, setPushConsent] = useState(false);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.brand}>EasyTrackNow</Text>
        <Text style={styles.subtitle}>Native UI skeleton • No WebView</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {tab === 'home' && (
          <View>
            <Text style={styles.heading}>Trust labels</Text>
            <Text style={styles.copy}>
              Every time and position shows how far it can be trusted. Scheduled and predicted
              items are never shown as live.
            </Text>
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
          <View style={styles.card}>
            <Text style={styles.heading}>Metro Planner (Native)</Text>
            <Text style={styles.copy}>
              Connects to /v1/metro endpoints. Nearby station lookup requests foreground
              single-shot location only on tap and never uploads coordinates.
            </Text>
          </View>
        )}

        {tab === 'rail' && (
          <View style={styles.card}>
            <Text style={styles.heading}>Live Rail Status (Display-only)</Text>
            <Text style={styles.copy}>
              Connects to /v1/rail endpoints with THIRD_PARTY_CROWDSOURCED or SCHEDULED
              labels. No PNR, seat availability, fares, or booking inside this screen.
            </Text>
          </View>
        )}

        {tab === 'privacy' && (
          <View style={styles.card}>
            <Text style={styles.heading}>Security & DPDP Privacy</Text>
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
        {(['home', 'metro', 'rail', 'privacy'] as const).map((t) => (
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
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  brand: { fontSize: 20, fontWeight: '700', color: '#0F172A' },
  subtitle: { fontSize: 12, color: '#475569', marginTop: 2 },
  content: { padding: 16, gap: 12 },
  heading: { fontSize: 18, fontWeight: '600', color: '#0F172A', marginBottom: 6 },
  copy: { fontSize: 14, color: '#334155', lineHeight: 20, marginBottom: 10 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 10, padding: 14, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 10 },
  badgeLive: { fontSize: 11, fontWeight: '700', color: '#065F46', marginBottom: 4 },
  badgeStatic: { fontSize: 11, fontWeight: '700', color: '#475569', marginBottom: 4 },
  cardText: { fontSize: 14, color: '#1E293B' },
  button: { backgroundColor: '#334155', padding: 12, borderRadius: 8, alignItems: 'center', marginTop: 8 },
  buttonActive: { backgroundColor: '#065F46', padding: 12, borderRadius: 8, alignItems: 'center', marginTop: 8 },
  buttonText: { color: '#FFFFFF', fontWeight: '600', fontSize: 14 },
  tabBar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  tabItem: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabItemActive: { borderTopWidth: 2, borderTopColor: '#0F172A' },
  tabText: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  tabTextActive: { color: '#0F172A' },
});
