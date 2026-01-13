import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  Animated,
  Platform,
  StatusBar,
  Dimensions,
} from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import useAuth from '../hooks/useAuth';
import { DrawerNavigator } from '../components/DrawerNavigator';
import { LoginScreen } from '../pages/LoginScreen';
import { DashboardScreen } from '../pages/DashboardScreen';
import { AttendanceScreen } from '../pages/AttendanceScreen';
import { EmployeesScreen } from '../pages/EmployeesScreen';
import { UsersScreen } from '../pages/UsersScreen';
import { OrganisationScreen } from '../pages/OrganisationScreen';
import { AboutScreen } from '../pages/AboutScreen';
import { ReportsScreen } from '../pages/ReportsScreen';
import { PayslipScreen } from '../pages/PayslipScreen';
import { setScreenNavigationCallback } from '../utils/screenNavigationService';

const Stack = createNativeStackNavigator();
const { width } = Dimensions.get('window');

// Enhanced professional color palette with semantic naming
const COLORS = {
  primary: '#2563eb',
  primaryDark: '#1e40af',
  primaryLight: '#dbeafe',
  primaryExtraLight: '#eff6ff',
  background: '#f8fafc',
  surface: '#ffffff',
  text: '#0f172a',
  textSecondary: '#64748b',
  textTertiary: '#94a3b8',
  border: '#e2e8f0',
  success: '#10b981',
  error: '#ef4444',
  warning: '#f59e0b',
  overlay: 'rgba(15, 23, 42, 0.6)',
};

// Loading screen with brand identity
const LoadingScreen: React.FC = () => {
  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  const scaleAnim = React.useRef(new Animated.Value(0.85)).current;
  const pulseAnim = React.useRef(new Animated.Value(1)).current;
  const spinValue = React.useRef(new Animated.Value(0)).current;
  const progressAnim = React.useRef(new Animated.Value(0)).current;
  const textFadeAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    // Entrance animation sequence
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: false,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 8,
        tension: 40,
        useNativeDriver: false,
      }),
    ]).start();

    // Delayed text fade in
    setTimeout(() => {
      Animated.timing(textFadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: false,
      }).start();
    }, 300);

    // Continuous pulse animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.08,
          duration: 1200,
          useNativeDriver: false,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: false,
        }),
      ])
    ).start();

    // Smooth spinning animation
    Animated.loop(
      Animated.timing(spinValue, {
        toValue: 1,
        duration: 2500,
        useNativeDriver: false,
      })
    ).start();

    // Progress bar animation
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 1800,
      useNativeDriver: false,
    }).start();
  }, []);

  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.loadingContainer}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />
      
      <Animated.View
        style={[
          styles.loadingContent,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        {/* Multiple decorative rings */}
        <Animated.View
          style={[
            styles.outerRing,
            styles.ring1,
            { transform: [{ rotate: spin }] },
          ]}
        />
        <Animated.View
          style={[
            styles.outerRing,
            styles.ring2,
            { transform: [{ rotate: spin }] },
          ]}
        />

        {/* Logo with gradient background effect */}
        <Animated.View
          style={[
            styles.logoContainer,
            { transform: [{ scale: pulseAnim }] },
          ]}
        >
          <View style={styles.logoGradient}>
            <View style={styles.logoBackground}>
              <MaterialIcons 
                name="face-retouching-natural" 
                size={64} 
                color={COLORS.primary} 
              />
            </View>
          </View>
        </Animated.View>

        {/* Loading text with fade in */}
        <Animated.View style={[styles.loadingTextContainer, { opacity: textFadeAnim }]}>
          <Text style={styles.loadingTitle}>Attendance System</Text>
          <Text style={styles.loadingSubtitle}>Loading your workspace...</Text>
        </Animated.View>

        {/* Elegant progress bar */}
        <View style={styles.progressBarContainer}>
          <View style={styles.progressBarTrack}>
            <Animated.View 
              style={[
                styles.progressBarFill,
                { width: progressWidth }
              ]} 
            />
          </View>
        </View>

        {/* Activity indicator */}
        <ActivityIndicator 
          size="large" 
          color={COLORS.primary} 
          style={styles.activityIndicator}
        />
      </Animated.View>
    </View>
  );
};

// Common header configuration
const commonHeaderOptions = {
  headerShown: false,
  contentStyle: {
    backgroundColor: COLORS.background,
  },
};

// Stack navigators with memoization
const DashboardStack = React.memo((): React.ReactElement => (
  <Stack.Navigator screenOptions={commonHeaderOptions}>
    <Stack.Screen
      name="DashboardHome"
      component={DashboardScreen}
      options={{ title: 'Dashboard' }}
    />
  </Stack.Navigator>
));

const AttendanceStack = React.memo((): React.ReactElement => (
  <Stack.Navigator screenOptions={commonHeaderOptions}>
    <Stack.Screen
      name="AttendanceHome"
      component={AttendanceScreen}
      options={{ title: 'Attendance' }}
    />
  </Stack.Navigator>
));

const EmployeesStack = React.memo((): React.ReactElement => (
  <Stack.Navigator screenOptions={commonHeaderOptions}>
    <Stack.Screen
      name="EmployeesHome"
      component={EmployeesScreen}
      options={{ title: 'Employees' }}
    />
  </Stack.Navigator>
));

const UsersStack = React.memo((): React.ReactElement => (
  <Stack.Navigator screenOptions={commonHeaderOptions}>
    <Stack.Screen
      name="UsersHome"
      component={UsersScreen}
      options={{ title: 'Users' }}
    />
  </Stack.Navigator>
));

const OrganisationStack = React.memo((): React.ReactElement => (
  <Stack.Navigator screenOptions={commonHeaderOptions}>
    <Stack.Screen
      name="OrganisationHome"
      component={OrganisationScreen}
      options={{ title: 'Organisation' }}
    />
  </Stack.Navigator>
));

const AboutStack = React.memo((): React.ReactElement => (
  <Stack.Navigator screenOptions={commonHeaderOptions}>
    <Stack.Screen
      name="AboutHome"
      component={AboutScreen}
      options={{ title: 'About' }}
    />
  </Stack.Navigator>
));

const ReportsStack = React.memo((): React.ReactElement => (
  <Stack.Navigator screenOptions={commonHeaderOptions}>
    <Stack.Screen
      name="ReportsHome"
      component={ReportsScreen}
      options={{ title: 'Reports' }}
    />
  </Stack.Navigator>
));

const PayslipStack = React.memo((): React.ReactElement => (
  <Stack.Navigator screenOptions={commonHeaderOptions}>
    <Stack.Screen
      name="PayslipHome"
      component={PayslipScreen}
      options={{ title: 'Payslip' }}
    />
  </Stack.Navigator>
));

interface AppDrawerProps {
  initialScreen?: string;
}

const AppDrawer: React.FC<AppDrawerProps> = ({
  initialScreen = 'DashboardTab',
}): React.ReactElement => {
  const [activeScreen, setActiveScreen] = useState(initialScreen);
  const fadeAnim = React.useRef(new Animated.Value(1)).current;
  const slideAnim = React.useRef(new Animated.Value(0)).current;


  // Optimized navigation handler with smooth transitions
  const handleNavigate = useCallback(
    (screen: string) => {
      if (screen === activeScreen) return;

      // Exit animation
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 120,
          useNativeDriver: false,
        }),
        Animated.timing(slideAnim, {
          toValue: -15,
          duration: 120,
          useNativeDriver: false,
        }),
      ]).start(() => {
        // Change screen
        setActiveScreen(screen);
        
        // Entry animation
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 180,
            useNativeDriver: false,
          }),
          Animated.spring(slideAnim, {
            toValue: 0,
            friction: 8,
            tension: 40,
            useNativeDriver: false,
          }),
        ]).start();
      });
    },
    [activeScreen, fadeAnim, slideAnim]
  );

  // Register navigation callback for child screens
  useEffect(() => {
    setScreenNavigationCallback((screenName: string) => {
      handleNavigate(screenName);
    });
  }, [handleNavigate]);

  // Memoized screen components mapping
  const screenComponents = useMemo(
    () => ({
      DashboardTab: <DashboardStack />,
      AttendanceTab: <AttendanceStack />,
      EmployeesTab: <EmployeesStack />,
      UsersTab: <UsersStack />,
      ReportsTab: <ReportsStack />,
      OrganisationTab: <OrganisationStack />,
      PayslipTab: <PayslipStack />,
      AboutTab: <AboutStack />,
    }),
    []
  );

  const renderScreen = useCallback(() => {
    return screenComponents[activeScreen as keyof typeof screenComponents] || <DashboardStack />;
  }, [activeScreen, screenComponents]);

  return (
    <DrawerNavigator activeScreen={activeScreen} onNavigate={handleNavigate}>
      <Animated.View
        style={[
          styles.screenContainer,
          {
            opacity: fadeAnim,
            transform: [{ translateX: slideAnim }],
          },
        ]}
      >
        {renderScreen()}
      </Animated.View>
    </DrawerNavigator>
  );
};

const RootNavigator: React.FC = (): React.ReactElement | null => {
  const { isAuthenticated, loading } = useAuth();
  const [isInitializing, setIsInitializing] = useState(true);
  const fadeInAnim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Minimum loading time for smooth UX
    const initTimer = setTimeout(() => {
      setIsInitializing(false);
      
      // Fade in content after loading
      Animated.timing(fadeInAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: false,
      }).start();
    }, 1500);

    return () => clearTimeout(initTimer);
  }, [fadeInAnim]);

  // Show loading screen during initialization
  if (loading || isInitializing) {
    return <LoadingScreen />;
  }

  return (
    <>
      <StatusBar
        barStyle={isAuthenticated ? 'dark-content' : 'light-content'}
        backgroundColor={isAuthenticated ? COLORS.surface : COLORS.primary}
        translucent={false}
      />

      <Animated.View style={[styles.rootContainer, { opacity: fadeInAnim }]}>
        <Stack.Navigator
          initialRouteName={isAuthenticated ? 'AppDrawer' : 'Login'}
          screenOptions={{
            headerShown: false,
            animation: Platform.select({
              ios: 'default',
              android: 'fade_from_bottom',
            }),
            animationDuration: 350,
            contentStyle: {
              backgroundColor: COLORS.background,
            },
          }}
        >
          {isAuthenticated ? (
            <Stack.Screen
              name="AppDrawer"
              component={AppDrawer}
              options={{ animation: 'fade', animationDuration: 400 }}
            />
          ) : (
            <Stack.Screen
              name="Login"
              component={LoginScreen}
              options={{ animation: 'fade', animationDuration: 400 }}
            />
          )}
        </Stack.Navigator>
      </Animated.View>
    </>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContent: {
    alignItems: 'center',
    justifyContent: 'center',
    width: width * 0.8,
  },
  outerRing: {
    position: 'absolute',
    borderRadius: 100,
    borderWidth: 2.5,
    borderColor: 'transparent',
  },
  ring1: {
    width: 180,
    height: 180,
    borderTopColor: COLORS.primaryLight,
    borderRightColor: COLORS.primaryLight,
  },
  ring2: {
    width: 200,
    height: 200,
    borderTopColor: COLORS.primaryExtraLight,
    borderLeftColor: COLORS.primaryExtraLight,
  },
  logoContainer: {
    zIndex: 10,
    marginBottom: 32,
  },
  logoGradient: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: COLORS.primary,
        shadowOffset: { width: 0, height: 16 },
        shadowOpacity: 0.2,
        shadowRadius: 32,
      },
      android: {
        elevation: 16,
      },
    }),
  },
  logoBackground: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: COLORS.primaryExtraLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: COLORS.primaryLight,
  },
  loadingTextContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  loadingTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  loadingSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textSecondary,
    letterSpacing: 0.2,
  },
  progressBarContainer: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 24,
  },
  progressBarTrack: {
    width: '80%',
    height: 4,
    backgroundColor: COLORS.primaryExtraLight,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 2,
  },
  activityIndicator: {
    marginTop: 8,
  },
  rootContainer: {
    flex: 1,
  },
  screenContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
});

export default RootNavigator;