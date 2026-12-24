import React, { useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

type Tab = 'explore' | 'book' | 'live' | 'trips';

const BOOKING_SERVICES = [
  { id: 'flights', title: 'Global Flights', badge: 'Partner Booking', desc: 'Compare domestic & international airlines with airport transit tips.' },
  { id: 'trains', title: 'Railways & Trains', badge: 'Official Portal', desc: 'Search trains, stop timelines & jump to authorised IRCTC booking.' },
  { id: 'buses', title: 'City & Intercity Buses', badge: 'Partner Booking', desc: 'AC sleeper, Volvo multi-axle & state RTC tickets across routes.' },
  { id: 'metro', title: 'City Metro Tickets', badge: 'Routes & QR', desc: 'Fastest metro routes, interchanges & official QR ticket portals.' },
  { id: 'hotels', title: 'Hotels & Stays', badge: 'Partner Rates', desc: 'Verified city hotels, beach resorts & transit-connected apartments.' },
  { id: 'vacations', title: 'Vacation Packages', badge: 'Curated Plans', desc: 'Multi-day holiday blueprints with zero hidden markup.' },
] as const;

const ACCURACY_BADGES = [
  { label: 'Live GPS', text: 'Direct verified vehicle GPS signal', live: true },
  { label: 'Official Feed', text: 'Direct operator or transit authority API', live: true },
  { label: 'Crowdsourced', text: 'Community-reported live status (display-only)', live: true },
  { label: 'Timetable', text: 'Scheduled arrival time (never labeled as live)', live: false },
  { label: 'Unavailable', text: 'Outdated or offline feed — position hidden honestly', live: false },
] as const;

export default function App() {
  const [tab, setTab] = useState<Tab>('explore');
  const [delayAlerts, setDelayAlerts] = useState(false);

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
        <View style={styles.statusPill}>
          <Text style={styles.statusPillText}>PLAN · BOOK · TRACK</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {tab === 'explore' && (
          <View>
            <View style={styles.heroCard}>
              <Text style={styles.heroEyebrow}>ANYTIME · ANYWHERE</Text>
              <Text style={styles.heroTitle}>Plan, Book &amp; Track Every Journey.</Text>
              <Text style={styles.heroCopy}>
                Flights, Trains, Buses, Metro, Hotels, and Vacations in one calm mobile app — with
                verified partner booking and honest live accuracy.
              </Text>
            </View>

            <Text style={styles.sectionTitle}>Quick Access</Text>
            <View style={[styles.card, styles.accentMetro]}>
              <Text style={styles.badgeStatic}>CITY METRO</Text>
              <Text style={styles.heading}>Kochi Metro · Aluva → M. G. Road</Text>
              <Text style={styles.copy}>14 stops · Direct Line 1 corridor with station guide.</Text>
            </View>
            <View style={[styles.card, styles.accentRail]}>
              <Text style={styles.badgeLive}>TRIP PLANNER</Text>
              <Text style={styles.heading}>Delhi → Goa · 4-Day Getaway</Text>
              <Text style={styles.copy}>Flights, stays, and day-by-day checklist ready to book.</Text>
            </View>
          </View>
        )}

        {tab === 'book' && (
          <View>
            <Text style={styles.sectionTitle}>Book with Verified Partners</Text>
            {BOOKING_SERVICES.map((svc) => (
              <View key={svc.id} style={styles.card}>
                <Text style={styles.badgeLive}>{svc.badge.toUpperCase()}</Text>
                <Text style={styles.heading}>{svc.title}</Text>
                <Text style={styles.cardText}>{svc.desc}</Text>
              </View>
            ))}
          </View>
        )}

        {tab === 'live' && (
          <View>
            <Text style={styles.sectionTitle}>How Live Accuracy Works</Text>
            {ACCURACY_BADGES.map((item) => (
              <View key={item.label} style={styles.card}>
                <Text style={item.live ? styles.badgeLive : styles.badgeStatic}>
                  {item.label.toUpperCase()}
                </Text>
                <Text style={styles.cardText}>{item.text}</Text>
              </View>
            ))}
          </View>
        )}

        {tab === 'trips' && (
          <View style={[styles.card, styles.accentPrivacy]}>
            <Text style={styles.badgeLive}>PRIVACY BUILT IN</Text>
            <Text style={styles.heading}>My Trips &amp; Preferences</Text>
            <Text style={styles.copy}>
              Saved trips and preferences stay privately on your device. Location is requested only
              when you tap to find a nearby station — never in the background.
            </Text>
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: delayAlerts }}
              onPress={() => setDelayAlerts((v) => !v)}
              style={delayAlerts ? styles.buttonActive : styles.button}
            >
              <Text style={styles.buttonText}>
                {delayAlerts ? 'Trip Delay Alerts: ON' : 'Trip Delay Alerts: OFF'}
              </Text>
            </Pressable>
          </View>
        )}
      </ScrollView>

      <View style={styles.tabBar}>
        {(
          [
            { id: 'explore', label: 'EXPLORE' },
            { id: 'book', label: 'BOOK' },
            { id: 'live', label: 'LIVE' },
            { id: 'trips', label: 'MY TRIPS' },
          ] as const
        ).map((t) => (
          <Pressable
            key={t.id}
            onPress={() => setTab(t.id)}
            style={[styles.tabItem, tab === t.id && styles.tabItemActive]}
          >
            <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]}>
              {t.label}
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
  statusPill: {
    backgroundColor: 'rgba(45, 212, 191, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.45)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusPillText: { fontSize: 10, fontWeight: '800', color: '#CCFBF1' },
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
  heading: { fontSize: 17, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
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
  cardText: { fontSize: 14, color: '#1E293B', lineHeight: 20 },
  button: { backgroundColor: '#0F172A', padding: 13, borderRadius: 10, alignItems: 'center', marginTop: 8 },
  buttonActive: { backgroundColor: '#0D9488', padding: 13, borderRadius: 10, alignItems: 'center', marginTop: 8 },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  tabBar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  tabItem: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabItemActive: { borderTopWidth: 3, borderTopColor: '#0D9488' },
  tabText: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  tabTextActive: { color: '#0F172A' },
});
