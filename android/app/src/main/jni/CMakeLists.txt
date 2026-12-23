cmake_minimum_required(VERSION 3.13)
project(appmodules)
# Retain React Native's default OnLoad and generated autolinking.
include(${REACT_ANDROID_DIR}/cmake-utils/ReactNative-application.cmake)
target_sources(appmodules PRIVATE TimeZone.cc)
