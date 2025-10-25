import "react-native-gesture-handler";
import React, { useState, useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import {
  StyleSheet,
  Platform,
  View,
  ActivityIndicator,
  Text,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NavigationContainer } from "@react-navigation/native";
import * as NavigationBar from "expo-navigation-bar";
import * as SystemUI from "expo-system-ui";
import * as Linking from "expo-linking";
import { supabase } from "./src/utils/supabase";
import SplashScreen from "./src/screens/SplashScreen";
import OnboardingScreen from "./src/screens/OnboardingScreen";
import SignInScreen from "./src/screens/SignIn";
import MainTabs from "./src/navigation/MainTabs";
import userStorage from "./src/utils/userStorage";
import SupabaseService from "./src/utils/SupabaseAnalytics";

type AppState = "splash" | "signin" | "onboarding" | "verifying" | "main";

function AppContent() {
  const [appState, setAppState] = useState<AppState>("splash");
  const insets = useSafeAreaInsets();

  useEffect(() => {
    setupSystemUI();
    setupDeepLinking();
  }, []);

  const setupDeepLinking = () => {
    Linking.getInitialURL().then(handleDeepLink);
    const sub = Linking.addEventListener("url", (e) => handleDeepLink(e.url));
    return () => sub.remove();
  };

  const handleDeepLink = async (url: string | null) => {
    if (!url) return;

    const { queryParams } = Linking.parse(url);

    if (queryParams?.token_hash && queryParams?.type) {
      console.log("📧 Email verification link clicked");

      setAppState("verifying");

      const { error: verifyError } = await supabase.auth.verifyOtp({
        token_hash: queryParams.token_hash as string,
        type: queryParams.type as any,
      });

      if (verifyError) {
        console.error("Verification failed:", verifyError);
        setAppState("signin");
        return;
      }

      const userProfile = await userStorage.getUserProfile();

      if (!userProfile?.email || !userProfile?.password) {
        console.error("No credentials found");
        setAppState("signin");
        return;
      }

      console.log("🔐 Signing in...");
      const { data: signInData, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: userProfile.email,
          password: userProfile.password,
        });

      if (signInError || !signInData.session) {
        console.error("Sign in failed:", signInError);
        setAppState("signin");
        return;
      }

      console.log("✅ Signed in successfully");

      console.log("📝 Creating profile...");
      const { error: insertError } = await supabase.from("users").insert({
        id: signInData.session.user.id,
        name: userProfile.name,
        password: userProfile.password,
        age: parseInt(userProfile.age),
        country: userProfile.country,
        state: userProfile.state,
        email: userProfile.email,
        onboarding_completed_at: new Date().toISOString(),
        total_swipes: 0,
        total_likes: 0,
        total_passes: 0,
      });

      if (insertError) {
        console.error("Profile creation failed:", insertError);
        setAppState("signin");
        return;
      }

      console.log("✅ Profile created");

      userProfile.password = "";
      await userStorage.saveUserProfile(userProfile);

      SupabaseService.setUserId(signInData.session.user.id);

      setAppState("main");
    }
  };

  const setupSystemUI = async () => {
    if (Platform.OS === "android") {
      await SystemUI.setBackgroundColorAsync("#000000");
      await NavigationBar.setButtonStyleAsync("light");
    }
  };

  const handleSplashFinish = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (session?.user) {
      const { data: profile } = await supabase
        .from("users")
        .select("id")
        .eq("id", session.user.id)
        .single();

      if (profile) {
        SupabaseService.setUserId(session.user.id);
        setAppState("main");
      } else {
        setAppState("signin");
      }
    } else {
      setAppState("signin");
    }
  };

  const renderScreen = () => {
    switch (appState) {
      case "splash":
        return <SplashScreen onFinish={handleSplashFinish} />;
      case "signin":
        return (
          <SignInScreen
            onSignInSuccess={() => setAppState("main")}
            onNavigateToSignUp={() => setAppState("onboarding")}
          />
        );
      case "onboarding":
        return (
          <OnboardingScreen
            onComplete={() => {}}
            onNavigateToSignIn={() => setAppState("signin")}
          />
        );
      case "verifying":
        return (
          <View style={styles.verifyingContainer}>
            <ActivityIndicator size="large" color="#fff" />
            <Text style={styles.verifyingText}>Setting up your account...</Text>
          </View>
        );
      case "main":
        return (
          <NavigationContainer children={<MainTabs />}>
            <MainTabs />
          </NavigationContainer>
          );
    }
  };

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <StatusBar style="light" backgroundColor="#000000" translucent />
      {renderScreen()}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider style={styles.safeAreaProvider}>
      <GestureHandlerRootView style={styles.gestureHandler}>
        <AppContent />
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeAreaProvider: { flex: 1, backgroundColor: "#000" },
  gestureHandler: { flex: 1, backgroundColor: "#000" },
  container: { flex: 1, backgroundColor: "#000" },
  verifyingContainer: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "center",
    alignItems: "center",
  },
  verifyingText: {
    color: "#fff",
    fontSize: 18,
    marginTop: 20,
  },
});