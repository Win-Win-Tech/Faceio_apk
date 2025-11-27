import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Linking,
} from 'react-native';

export const AboutScreen: React.FC = (): React.ReactElement => {
  const handleOpenLink = (url: string) => {
    Linking.openURL(url).catch(() => {
      alert('Unable to open link');
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>About</Text>
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.section}>
          <Text style={styles.icon}>📱</Text>
          <Text style={styles.appName}>Faceio Mobile</Text>
          <Text style={styles.version}>Version 1.0.0</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About This App</Text>
          <Text style={styles.sectionText}>
            Faceio is a comprehensive facial recognition-based attendance tracking system.
            It uses advanced computer vision technology to identify and mark employee attendance
            automatically.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Key Features</Text>
          <View style={styles.featureItem}>
            <Text style={styles.featureIcon}>✓</Text>
            <Text style={styles.featureText}>Facial Recognition Technology</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureIcon}>✓</Text>
            <Text style={styles.featureText}>Real-time Attendance Marking</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureIcon}>✓</Text>
            <Text style={styles.featureText}>Employee Management</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureIcon}>✓</Text>
            <Text style={styles.featureText}>Attendance Reports</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureIcon}>✓</Text>
            <Text style={styles.featureText}>Multi-location Support</Text>
          </View>
          <View style={styles.featureItem}>
            <Text style={styles.featureIcon}>✓</Text>
            <Text style={styles.featureText}>User and Organization Management</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Additional Details</Text>
          <View style={styles.techItem}>
            <Text style={styles.techLabel}>Developed By:</Text>
            <Text style={styles.techValue}>CloudGen Technologies</Text>
          </View>
          <View style={styles.techItem}>
            <Text style={styles.techLabel}>Get in Touch</Text>
            <Text style={styles.techValue}>Phone : +91 8946066577</Text>
          </View>
          <View style={styles.techItem}>
            <Text style={styles.techLabel}>Get in Touch</Text>
            <Text style={styles.techValue}>Mobile : +91 6369070815</Text>
          </View>
          {/* <View style={styles.techItem}>
            <Text style={styles.techLabel}>Address</Text>
            <Text style={styles.techValue}>        Plot #16, Arun Hi-Tech City
              Surya Nagar, Madurai, Tamil Nadu</Text>
          </View> */}
          
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Company Information</Text>
          <Text style={styles.companyText}>Faceio Attendance System</Text>
          <Text style={styles.companySubtext}>Powered by Win-Win Tech</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Contact & Support</Text>
          <TouchableOpacity
            style={styles.linkButton}
            onPress={() => handleOpenLink('mailto:sales@cloudgentechnologies.com')}
          >
            <Text style={styles.linkText}>📧 sales@cloudgentechnologies.com</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.linkButton}
            onPress={() => handleOpenLink('https://www.cloudgentechnologies.com')}
          >
            <Text style={styles.linkText}>🌐 www.cloudgentechnologies.com</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Legal</Text>
          <Text style={styles.legalText}>
            © 2025 Faceio. All rights reserved.
          </Text>
          <Text style={styles.legalText}>
            This application is provided as-is for authorized users only.
          </Text>
          <Text style={styles.legalText}>
            Unauthorized access is prohibited.
          </Text>
        </View>

        <View style={styles.footerSection}>
          <Text style={styles.footerText}>Thank you for using Faceio!</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  icon: {
    fontSize: 48,
    textAlign: 'center',
    marginBottom: 12,
  },
  appName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 4,
  },
  version: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    paddingBottom: 8,
  },
  sectionText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 22,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  featureIcon: {
    fontSize: 16,
    color: '#4caf50',
    marginRight: 10,
    fontWeight: 'bold',
  },
  featureText: {
    fontSize: 14,
    color: '#666',
    flex: 1,
  },
  techItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  techLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  techValue: {
    fontSize: 14,
    color: '#1976d2',
    fontWeight: '600',
  },
  companyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    marginBottom: 4,
  },
  companySubtext: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  linkButton: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 8,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
  },
  linkText: {
    fontSize: 14,
    color: '#1976d2',
    fontWeight: '500',
  },
  legalText: {
    fontSize: 12,
    color: '#999',
    lineHeight: 18,
    marginBottom: 4,
  },
  footerSection: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
});
