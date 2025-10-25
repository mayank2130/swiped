import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Text } from "react-native";
import SwipeFeed from "../screens/SwipeFeed";
import { WishlistScreen } from "../screens/Wishlist";
import { FontAwesome6 } from "@expo/vector-icons";
import { MaterialIcons } from '@react-native-vector-icons/material-icons';

export type MainTabParamList = {
  Feed: undefined;
  Wishlist: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();

const MainTabs: React.FC = () => {
  return (
    <Tab.Navigator
      initialRouteName="Feed"
      children={<SwipeFeed />}
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: "#000",
          borderTopWidth: 1,
          borderTopColor: "#1a1a1a",
          height: 60,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarActiveTintColor: "#32a852",
        tabBarInactiveTintColor: "#666",
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "600",
        },
      }}
    >
      <Tab.Screen
        name="Feed"
        component={SwipeFeed}
        options={{
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="view-stream" color={color} size={24} />
          ),
        }}
      />
      <Tab.Screen
        name="Wishlist"
        component={WishlistScreen}
        options={{
          tabBarIcon: ({ color }) => (
            <FontAwesome6 name="boxes-packing" color={color} size={24} />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

export default MainTabs;