import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  Vibration,
  SafeAreaView,
  StatusBar,
  BackHandler,
  Modal,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import Svg, { Path, Circle, Line } from 'react-native-svg';

const GLASS_ML = 250; // 1 cup / glass = 250 ml
const SNOOZE_MINUTES_PER_GLASS = 20;

const parsePositiveInt = (rawText) => {
  const trimmed = String(rawText ?? '').trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num <= 0) return null;
  return num;
};

const getLocalDateKey = (dateObj = new Date()) => {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatDisplayDate = (dateKey) => {
  if (!dateKey) return '';
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return dt.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatGlassesCount = (mlAmount) => {
  const numMl = Number(mlAmount || 0);
  if (numMl <= 0) return '0 cups';
  const rawGlasses = numMl / GLASS_ML;
  const rounded = Math.round(rawGlasses * 100) / 100;
  const displayNum = Number.isInteger(rounded) ? rounded : parseFloat(rounded.toFixed(2));
  return `${displayNum} ${displayNum === 1 ? 'cup' : 'cups'}`;
};

const DropletIcon = ({ color = '#0284C7', size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill={color === '#FFFFFF' ? 'rgba(255,255,255,0.28)' : 'none'}
    />
  </Svg>
);

const RefreshIcon = ({ color = '#083344', size = 15 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M21 12a9 9 0 0 0-15.5-6.36L3 8"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M3 3v5h5"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M3 12a9 9 0 0 0 15.5 6.36L21 16"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M21 21v-5h-5"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const SunIcon = ({ color = '#FFFFFF', size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={4.5} stroke={color} strokeWidth={2.2} />
    <Line x1={12} y1={2} x2={12} y2={5} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    <Line x1={12} y1={19} x2={12} y2={22} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    <Line x1={2} y1={12} x2={5} y2={12} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    <Line x1={19} y1={12} x2={22} y2={12} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    <Line x1={4.93} y1={4.93} x2={7.05} y2={7.05} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    <Line x1={16.95} y1={16.95} x2={19.07} y2={19.07} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    <Line x1={16.95} y1={7.05} x2={19.07} y2={4.93} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    <Line x1={4.93} y1={19.07} x2={7.05} y2={16.95} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
  </Svg>
);

const ClockIcon = ({ color = '#FFFFFF', size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={2.2} />
    <Path
      d="M12 7v5l3.5 2"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const GearIcon = ({ color = '#0284C7', size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx={12} cy={12} r={3} stroke={color} strokeWidth={2} />
  </Svg>
);

const InfoIcon = ({ color = '#0284C7', size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={2.2} />
    <Line x1={12} y1={16} x2={12} y2={11} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    <Circle cx={12} cy={7.5} r={1.2} fill={color} />
  </Svg>
);

const HelpCircleIcon = ({ color = '#0D9488', size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={2.2} />
    <Path
      d="M9.5 9a2.5 2.5 0 0 1 4.8 1c0 1.7-2.3 2.2-2.3 3.8"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx={12} cy={17} r={1.2} fill={color} />
  </Svg>
);

const PlusIcon = ({ color = '#FFFFFF', size = 24 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Line x1={12} y1={5} x2={12} y2={19} stroke={color} strokeWidth={2.6} strokeLinecap="round" />
    <Line x1={5} y1={12} x2={19} y2={12} stroke={color} strokeWidth={2.6} strokeLinecap="round" />
  </Svg>
);

const BackArrowIcon = ({ color = '#083344', size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M19 12H5M12 19l-7-7 7-7"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default function App() {
  const [currentScreen, setCurrentScreen] = useState('Home');
  const [activeDateKey, setActiveDateKey] = useState(getLocalDateKey());
  const [dailyGoal, setDailyGoal] = useState(2000);
  const [isCustomGoalActive, setIsCustomGoalActive] = useState(false);
  const [currentIntake, setCurrentIntake] = useState(0);

  // Unit choices: 'cups' or 'ml'
  const [drinkUnit, setDrinkUnit] = useState('cups');
  const [drinkCustomInput, setDrinkCustomInput] = useState('');
  const [goalUnit, setGoalUnit] = useState('cups');
  const [goalCustomInput, setGoalCustomInput] = useState('');

  const [history, setHistory] = useState([]);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState([]);
  const [isHistorySelectionMode, setIsHistorySelectionMode] = useState(false);

  const [goalChecklist, setGoalChecklist] = useState([]);
  const [checklistFilter, setChecklistFilter] = useState('all');
  const [temperature, setTemperature] = useState(null);
  const [weatherConditionLabel, setWeatherConditionLabel] = useState('Checking Weather');
  const [isRefreshingWeather, setIsRefreshingWeather] = useState(false);
  const [recommendedGlasses, setRecommendedGlasses] = useState(8);
  const [recommendedGoalMl, setRecommendedGoalMl] = useState(2000);
  const [hydrationGuidelineText, setHydrationGuidelineText] = useState(
    'Checking local temperature for your daily cups...'
  );
  const [vibrationIntervalSeconds, setVibrationIntervalSeconds] = useState(60);
  const [tempIntervalInput, setTempIntervalInput] = useState('60');
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const [isHeatAlertActive, setIsHeatAlertActive] = useState(false);
  const [snoozeUntil, setSnoozeUntil] = useState(null);
  const [snoozeMinutesApplied, setSnoozeMinutesApplied] = useState(0);
  const [remainingSnoozeSec, setRemainingSnoozeSec] = useState(0);
  const [themeMode, setThemeMode] = useState('aqua');
  const [modalType, setModalType] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState({
    visible: false,
    title: '',
    message: '',
    onConfirm: null,
  });

  const vibrationTimerRef = useRef(null);
  const vibrationActiveRef = useRef(false);
  const snoozeTimeoutRef = useRef(null);

  const openConfirmModal = (title, message, onConfirm) => {
    setConfirmDialog({
      visible: true,
      title,
      message,
      onConfirm,
    });
  };

  const closeConfirmModal = () => {
    setConfirmDialog({
      visible: false,
      title: '',
      message: '',
      onConfirm: null,
    });
  };

  const exitHistorySelectionMode = () => {
    setIsHistorySelectionMode(false);
    setSelectedHistoryIds([]);
  };

  useEffect(() => {
    if (currentScreen !== 'History' && isHistorySelectionMode) {
      exitHistorySelectionMode();
    }
  }, [currentScreen]);

  useEffect(() => {
    const backAction = () => {
      if (confirmDialog.visible) {
        closeConfirmModal();
        return true;
      }
      if (modalType) {
        setModalType(null);
        return true;
      }
      if (currentScreen === 'History' && isHistorySelectionMode) {
        exitHistorySelectionMode();
        return true;
      }
      if (currentScreen !== 'Home') {
        if (currentScreen === 'About' || currentScreen === 'HelpCenter') {
          setCurrentScreen('Settings');
        } else {
          setCurrentScreen('Home');
        }
        return true;
      }
      return false;
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => backHandler.remove();
  }, [currentScreen, modalType, confirmDialog.visible, isHistorySelectionMode]);

  useEffect(() => {
    loadSavedDataAndCheckDate();
    checkWeatherAndSetupHeatAlert();
    return () => {
      clearAllTimers();
    };
  }, []);

  useEffect(() => {
    const dayWatcher = setInterval(async () => {
      const latestKey = getLocalDateKey();
      if (latestKey !== activeDateKey) {
        setActiveDateKey(latestKey);
        setCurrentIntake(0);
        setIsCustomGoalActive(false);
        setSnoozeUntil(null);
        setSnoozeMinutesApplied(0);
        setRemainingSnoozeSec(0);
        stopVibrationLoop();
        await AsyncStorage.setItem('@current_intake', '0');
        await AsyncStorage.setItem('@last_saved_date_key', latestKey);
        await AsyncStorage.removeItem('@custom_goal_date_key');
        await AsyncStorage.removeItem('@snooze_until');
        await checkWeatherAndSetupHeatAlert();
      }
    }, 30000);
    return () => clearInterval(dayWatcher);
  }, [activeDateKey]);

  useEffect(() => {
    if (!snoozeUntil) {
      setRemainingSnoozeSec(0);
      return;
    }
    const updateRemaining = () => {
      const diffSec = Math.max(0, Math.ceil((snoozeUntil - Date.now()) / 1000));
      setRemainingSnoozeSec(diffSec);
      if (diffSec <= 0) {
        setSnoozeUntil(null);
        setSnoozeMinutesApplied(0);
        AsyncStorage.removeItem('@snooze_until').catch(() => {});
      }
    };
    updateRemaining();
    const ticker = setInterval(updateRemaining, 1000);
    return () => clearInterval(ticker);
  }, [snoozeUntil]);

  useEffect(() => {
    const isGoalReached = currentIntake >= dailyGoal;
    const isSnoozed = snoozeUntil !== null && Date.now() < snoozeUntil;
    if (isHeatAlertActive && remindersEnabled && !isGoalReached && !isSnoozed) {
      startVibrationLoop(vibrationIntervalSeconds);
    } else {
      stopVibrationLoop();
    }
  }, [
    vibrationIntervalSeconds,
    isHeatAlertActive,
    remindersEnabled,
    currentIntake,
    dailyGoal,
    snoozeUntil,
  ]);

  const clearAllTimers = () => {
    if (vibrationTimerRef.current) {
      clearInterval(vibrationTimerRef.current);
      vibrationTimerRef.current = null;
    }
    if (snoozeTimeoutRef.current) {
      clearTimeout(snoozeTimeoutRef.current);
      snoozeTimeoutRef.current = null;
    }
    vibrationActiveRef.current = false;
    Vibration.cancel();
  };

  const syncChecklistWithIntake = async (list, historyLogs, currentDateKey) => {
    const updated = list.map((item) => {
      if (item.targetDate === currentDateKey) {
        if (item.manualOverride) {
          return item;
        }
        const createdAtTs = Number(item.createdAt || 0);
        const intakeAfterTarget = historyLogs.reduce((sum, log) => {
          const logDateKey = log.dateKey || currentDateKey;
          const logTs = Number(log.timestamp || log.id || 0);
          if (logDateKey === currentDateKey && logTs >= createdAtTs) {
            return sum + Number(log.amount || 0);
          }
          return sum;
        }, 0);
        const metTarget = intakeAfterTarget >= Number(item.targetMl || 0);
        return { ...item, status: metTarget ? 'Drank' : 'Not Yet' };
      }
      return item;
    });
    setGoalChecklist(updated);
    await AsyncStorage.setItem('@goal_checklist', JSON.stringify(updated));
    return updated;
  };

  const loadSavedDataAndCheckDate = async () => {
    try {
      const savedGoal = await AsyncStorage.getItem('@daily_goal');
      const savedHistory = await AsyncStorage.getItem('@water_history');
      const savedInterval = await AsyncStorage.getItem('@vibe_interval');
      const savedTheme = await AsyncStorage.getItem('@theme_mode');
      const savedChecklist = await AsyncStorage.getItem('@goal_checklist');
      const lastSavedDateKey = await AsyncStorage.getItem('@last_saved_date_key');
      const savedCustomGoalKey = await AsyncStorage.getItem('@custom_goal_date_key');
      const savedSnoozeUntil = await AsyncStorage.getItem('@snooze_until');
      const todayKey = getLocalDateKey();
      setActiveDateKey(todayKey);

      let parsedGoal = 2000;
      if (savedGoal) {
        parsedGoal = parseInt(savedGoal, 10) || 2000;
        setDailyGoal(parsedGoal);
      }

      let parsedHistory = [];
      if (savedHistory) {
        parsedHistory = JSON.parse(savedHistory);
        setHistory(parsedHistory);
      }

      if (savedInterval) {
        setVibrationIntervalSeconds(parseInt(savedInterval, 10));
        setTempIntervalInput(savedInterval);
      }
      if (savedTheme === 'aqua' || savedTheme === 'ocean') {
        setThemeMode(savedTheme);
      }
      if (savedSnoozeUntil) {
        const parsedUntil = parseInt(savedSnoozeUntil, 10);
        if (!isNaN(parsedUntil) && parsedUntil > Date.now()) {
          setSnoozeUntil(parsedUntil);
          const minsLeft = Math.ceil((parsedUntil - Date.now()) / 60000);
          setSnoozeMinutesApplied(minsLeft);
        } else {
          await AsyncStorage.removeItem('@snooze_until');
        }
      }

      let activeIntake = 0;
      if (lastSavedDateKey !== todayKey) {
        setCurrentIntake(0);
        await AsyncStorage.setItem('@current_intake', '0');
        await AsyncStorage.setItem('@last_saved_date_key', todayKey);
        await AsyncStorage.removeItem('@custom_goal_date_key');
      } else {
        const savedIntake = await AsyncStorage.getItem('@current_intake');
        if (savedIntake) {
          activeIntake = parseInt(savedIntake, 10) || 0;
          setCurrentIntake(activeIntake);
        }
      }

      if (savedChecklist) {
        const parsedList = JSON.parse(savedChecklist);
        await syncChecklistWithIntake(parsedList, parsedHistory, todayKey);
        const todayActiveItem = parsedList.find((item) => item.targetDate === todayKey);
        if (todayActiveItem && Number(todayActiveItem.targetMl) > 0) {
          setDailyGoal(Number(todayActiveItem.targetMl));
          setIsCustomGoalActive(true);
          await AsyncStorage.setItem('@daily_goal', String(todayActiveItem.targetMl));
          await AsyncStorage.setItem('@custom_goal_date_key', todayKey);
        } else {
          setIsCustomGoalActive(savedCustomGoalKey === todayKey);
        }
      } else {
        const defaultList = [
          {
            id: 'init-1',
            label: `Drink ${formatGlassesCount(parsedGoal)} (${parsedGoal} ml)`,
            targetMl: parsedGoal,
            targetDate: todayKey,
            createdAt: 0,
            status: activeIntake >= parsedGoal ? 'Drank' : 'Not Yet',
          },
        ];
        setGoalChecklist(defaultList);
        await AsyncStorage.setItem('@goal_checklist', JSON.stringify(defaultList));
      }
    } catch (e) {
      console.log('Error loading data', e);
    }
  };

  const applyTemperatureHydrationRules = async (rawTemp) => {
    const temp = Math.round(Number(rawTemp) * 10) / 10;
    setTemperature(temp);
    let targetGlasses = 8;
    let conditionText = 'Mild & Pleasant';
    let instruction = '';

    if (temp >= 38) {
      targetGlasses = 15;
      conditionText = 'Extreme Heat';
      instruction = `Super init (${temp}°C): ${targetGlasses} cups (${targetGlasses * GLASS_ML} ml) ang bagay ngayon.`;
    } else if (temp >= 35) {
      targetGlasses = 13;
      conditionText = 'Very Hot';
      instruction = `Init sobra (${temp}°C): ${targetGlasses} cups (${targetGlasses * GLASS_ML} ml) ang sapat ngayong araw.`;
    } else if (temp >= 31) {
      targetGlasses = 11;
      conditionText = 'Hot Weather';
      instruction = `Mainit ngayon (${temp}°C): ${targetGlasses} cups (${targetGlasses * GLASS_ML} ml) ang sakto.`;
    } else if (temp >= 27) {
      targetGlasses = 9;
      conditionText = 'Warm Breeze';
      instruction = `Medyo mainit (${temp}°C): ${targetGlasses} cups (${targetGlasses * GLASS_ML} ml) ang bagay ngayon.`;
    } else if (temp >= 20) {
      targetGlasses = 8;
      conditionText = 'Mild & Pleasant';
      instruction = `Sakto lang ang init (${temp}°C): ${targetGlasses} cups (${targetGlasses * GLASS_ML} ml) ang kailangan mo.`;
    } else {
      targetGlasses = 7;
      conditionText = 'Cool Weather';
      instruction = `Malamig-lamig (${temp}°C): ${targetGlasses} cups (${targetGlasses * GLASS_ML} ml) lang ang kailangan mo.`;
    }

    const targetMl = targetGlasses * GLASS_ML;
    setWeatherConditionLabel(conditionText);
    setRecommendedGlasses(targetGlasses);
    setRecommendedGoalMl(targetMl);
    setHydrationGuidelineText(instruction);

    const hasCustomGoalToday = await AsyncStorage.getItem('@custom_goal_date_key');
    if (hasCustomGoalToday !== getLocalDateKey()) {
      setIsCustomGoalActive(false);
      setDailyGoal(targetMl);
      await AsyncStorage.setItem('@daily_goal', targetMl.toString());
    } else {
      setIsCustomGoalActive(true);
    }

    if (temp >= 31) {
      setIsHeatAlertActive(true);
    } else {
      setIsHeatAlertActive(false);
      stopVibrationLoop();
    }
  };

  const checkWeatherAndSetupHeatAlert = async () => {
    setIsRefreshingWeather(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        await applyTemperatureHydrationRules(25);
        setIsRefreshingWeather(false);
        return;
      }
      let location = await Location.getLastKnownPositionAsync({});
      if (!location) {
        location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
      }
      const { latitude, longitude } = location.coords;
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature&timezone=auto&_=${Date.now()}`;
      const response = await fetch(url, { cache: 'no-store' });
      const data = await response.json();
      if (data && data.current && typeof data.current.temperature_2m === 'number') {
        await applyTemperatureHydrationRules(data.current.temperature_2m);
      } else {
        await applyTemperatureHydrationRules(25);
      }
    } catch (error) {
      console.log('Weather Check Error:', error);
      await applyTemperatureHydrationRules(25);
    } finally {
      setIsRefreshingWeather(false);
    }
  };

  const startVibrationLoop = (intervalSec) => {
    stopVibrationLoop();
    triggerExtendedVibrationPattern();
    vibrationTimerRef.current = setInterval(() => {
      triggerExtendedVibrationPattern();
    }, intervalSec * 1000);
  };

  const stopVibrationLoop = () => {
    if (vibrationTimerRef.current) {
      clearInterval(vibrationTimerRef.current);
      vibrationTimerRef.current = null;
    }
    vibrationActiveRef.current = false;
    Vibration.cancel();
  };

  const triggerExtendedVibrationPattern = () => {
    if (vibrationActiveRef.current) return;
    vibrationActiveRef.current = true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    const longPattern = [0, 700, 350, 700, 350, 700, 350, 700, 350, 700];
    Vibration.vibrate(longPattern);
    setTimeout(() => {
      vibrationActiveRef.current = false;
    }, 8000);
  };

  const applyDrinkSnooze = async (amountMl) => {
    const addedMins = Math.round((amountMl / GLASS_ML) * SNOOZE_MINUTES_PER_GLASS);
    if (addedMins < 1) return { addedMins: 0, totalMins: 0 };

    const addedMs = addedMins * 60 * 1000;
    const now = Date.now();
    const baseUntil = snoozeUntil !== null && snoozeUntil > now ? snoozeUntil : now;
    const targetUntil = baseUntil + addedMs;
    const totalRemainingMs = targetUntil - now;
    const totalMins = Math.ceil(totalRemainingMs / 60000);

    stopVibrationLoop();
    setSnoozeUntil(targetUntil);
    setSnoozeMinutesApplied(totalMins);
    setRemainingSnoozeSec(Math.ceil(totalRemainingMs / 1000));
    await AsyncStorage.setItem('@snooze_until', targetUntil.toString());

    if (snoozeTimeoutRef.current) {
      clearTimeout(snoozeTimeoutRef.current);
    }
    snoozeTimeoutRef.current = setTimeout(() => {
      setSnoozeUntil(null);
      setSnoozeMinutesApplied(0);
      AsyncStorage.removeItem('@snooze_until').catch(() => {});
    }, totalRemainingMs);

    return { addedMins, totalMins };
  };

  const handleCancelSnooze = async () => {
    if (snoozeTimeoutRef.current) {
      clearTimeout(snoozeTimeoutRef.current);
      snoozeTimeoutRef.current = null;
    }
    setSnoozeUntil(null);
    setSnoozeMinutesApplied(0);
    setRemainingSnoozeSec(0);
    await AsyncStorage.removeItem('@snooze_until');
    Alert.alert('Snooze Cancelled', 'Alert timer is active again.');
  };

  const trimSnoozeForRemovedDrink = async (amountMl) => {
    if (!snoozeUntil || snoozeUntil <= Date.now()) return 0;
    const removedMins = Math.round((amountMl / GLASS_ML) * SNOOZE_MINUTES_PER_GLASS);
    if (removedMins <= 0) return 0;

    const nextUntil = snoozeUntil - removedMins * 60 * 1000;
    if (nextUntil <= Date.now()) {
      if (snoozeTimeoutRef.current) {
        clearTimeout(snoozeTimeoutRef.current);
        snoozeTimeoutRef.current = null;
      }
      setSnoozeUntil(null);
      setSnoozeMinutesApplied(0);
      setRemainingSnoozeSec(0);
      await AsyncStorage.removeItem('@snooze_until');
    } else {
      setSnoozeUntil(nextUntil);
      const minsLeft = Math.ceil((nextUntil - Date.now()) / 60000);
      setSnoozeMinutesApplied(minsLeft);
      setRemainingSnoozeSec(Math.ceil((nextUntil - Date.now()) / 1000));
      await AsyncStorage.setItem('@snooze_until', nextUntil.toString());
    }
    return removedMins;
  };

  const handleRecordIntake = async (amount) => {
    const total = currentIntake + amount;
    const todayKey = getLocalDateKey();
    const todayStr = new Date().toLocaleDateString();
    const cupsLabel = formatGlassesCount(amount);
    const nowTs = Date.now();

    const newLog = {
      id: nowTs.toString(),
      timestamp: nowTs,
      amount,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      date: todayStr,
      dateKey: todayKey,
    };

    const updatedHistory = [newLog, ...history];
    setCurrentIntake(total);
    setHistory(updatedHistory);
    await AsyncStorage.setItem('@current_intake', total.toString());
    await AsyncStorage.setItem('@water_history', JSON.stringify(updatedHistory));
    await AsyncStorage.setItem('@last_saved_date_key', todayKey);
    await syncChecklistWithIntake(goalChecklist, updatedHistory, todayKey);

    const { addedMins, totalMins } = await applyDrinkSnooze(amount);
    const snoozeMsg =
      addedMins > 0
        ? `\n\n+${addedMins} mins added (${cupsLabel}). Total pause: ${totalMins} mins.`
        : '';

    if (total >= dailyGoal && currentIntake < dailyGoal) {
      Alert.alert(
        'Goal Reached',
        `You hit your ${formatGlassesCount(dailyGoal)} (${dailyGoal} ml) target today!${snoozeMsg}`
      );
    } else {
      Alert.alert(
        'Logged',
        `Added ${cupsLabel} (${amount} ml).${snoozeMsg}`
      );
    }
    setCurrentScreen('Home');
  };

  const handleLongPressHistoryItem = (id) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const strId = String(id);
    if (!isHistorySelectionMode) {
      setIsHistorySelectionMode(true);
      setSelectedHistoryIds([strId]);
    } else {
      toggleHistorySelection(strId);
    }
  };

  const toggleHistorySelection = (id) => {
    const strId = String(id);
    setSelectedHistoryIds((prev) => {
      const exists = prev.includes(strId);
      const next = exists ? prev.filter((item) => item !== strId) : [...prev, strId];
      if (next.length === 0) {
        setIsHistorySelectionMode(false);
      }
      return next;
    });
  };

  const handleToggleSelectAllHistory = () => {
    if (selectedHistoryIds.length === history.length) {
      setSelectedHistoryIds([]);
    } else {
      setSelectedHistoryIds(history.map((item) => String(item.id)));
    }
  };

  const performDeleteSelectedHistoryItems = async () => {
    if (selectedHistoryIds.length === 0) return;

    const todayKey = getLocalDateKey();
    const selectedSet = new Set(selectedHistoryIds.map(String));
    const itemsToRemove = history.filter((item) => selectedSet.has(String(item.id)));
    const remainingHistory = history.filter((item) => !selectedSet.has(String(item.id)));

    setHistory(remainingHistory);
    await AsyncStorage.setItem('@water_history', JSON.stringify(remainingHistory));

    let trimmedMins = 0;
    if (remainingHistory.length === 0) {
      setCurrentIntake(0);
      setSnoozeUntil(null);
      setSnoozeMinutesApplied(0);
      setRemainingSnoozeSec(0);
      stopVibrationLoop();
      await AsyncStorage.setItem('@current_intake', '0');
      await AsyncStorage.removeItem('@snooze_until');
      await syncChecklistWithIntake(goalChecklist, [], todayKey);
    } else {
      const removedTodayMl = itemsToRemove.reduce((sum, entry) => {
        const entryDateKey = entry.dateKey || todayKey;
        return entryDateKey === todayKey ? sum + Number(entry.amount || 0) : sum;
      }, 0);

      if (removedTodayMl > 0) {
        const nextIntake = Math.max(0, currentIntake - removedTodayMl);
        setCurrentIntake(nextIntake);
        await AsyncStorage.setItem('@current_intake', String(nextIntake));
        await syncChecklistWithIntake(goalChecklist, remainingHistory, todayKey);
        trimmedMins = await trimSnoozeForRemovedDrink(removedTodayMl);
      }
    }

    exitHistorySelectionMode();
    if (trimmedMins > 0) {
      Alert.alert(
        'Records Deleted',
        `Removed selected entries and trimmed ${trimmedMins}m from your snooze timer.`
      );
    }
  };

  const handleDeleteSelectedHistory = () => {
    const count = selectedHistoryIds.length;
    if (count === 0) return;

    const isAll = count === history.length;
    openConfirmModal(
      isAll ? 'Delete All History' : `Delete ${count} Record${count > 1 ? 's' : ''}`,
      isAll
        ? 'Delete all recorded water entries? This will also reset today’s logged intake to 0 ml.'
        : `Are you sure you want to delete ${count} selected water record${count > 1 ? 's' : ''}?`,
      performDeleteSelectedHistoryItems
    );
  };

  const handleSaveGoal = async (newGoalMl) => {
    try {
      const todayKey = getLocalDateKey();
      const nowTs = Date.now();
      await AsyncStorage.setItem('@last_saved_date_key', todayKey);
      await AsyncStorage.setItem('@custom_goal_date_key', todayKey);
      setIsCustomGoalActive(true);
      setDailyGoal(newGoalMl);
      await AsyncStorage.setItem('@daily_goal', newGoalMl.toString());

      const cupsText = formatGlassesCount(newGoalMl);
      const newChecklistItem = {
        id: nowTs.toString(),
        label: `Drink ${cupsText} (${newGoalMl} ml)`,
        targetMl: newGoalMl,
        targetDate: todayKey,
        createdAt: nowTs,
        status: 'Not Yet',
        manualOverride: false,
      };
      const updatedChecklist = [newChecklistItem, ...goalChecklist];
      setGoalChecklist(updatedChecklist);
      await AsyncStorage.setItem('@goal_checklist', JSON.stringify(updatedChecklist));
      Alert.alert(
        'Target Saved',
        `Added ${cupsText} (${newGoalMl} ml) custom target for ${formatDisplayDate(todayKey)}.`
      );
    } catch (e) {
      console.log(e);
    }
  };

  const handleUseWeatherRecommendedGoal = async () => {
    try {
      await AsyncStorage.removeItem('@custom_goal_date_key');
      setIsCustomGoalActive(false);
      setDailyGoal(recommendedGoalMl);
      await AsyncStorage.setItem('@daily_goal', String(recommendedGoalMl));
      Alert.alert(
        'Weather Target Active',
        `Switched daily goal back to weather recommendation: ${recommendedGlasses} cups (${recommendedGoalMl} ml).`
      );
    } catch (e) {
      console.log(e);
    }
  };

  const handleToggleChecklistItem = async (item) => {
    const todayKey = getLocalDateKey();
    if (item.targetDate < todayKey) {
      Alert.alert(
        'Date Passed',
        `This item was for ${formatDisplayDate(item.targetDate)}. Past dates cannot be marked as Drank.`
      );
      return;
    }
    const nextStatus = item.status === 'Drank' ? 'Not Yet' : 'Drank';
    const updated = goalChecklist.map((entry) =>
      String(entry.id) === String(item.id)
        ? { ...entry, status: nextStatus, manualOverride: true }
        : entry
    );
    setGoalChecklist(updated);
    await AsyncStorage.setItem('@goal_checklist', JSON.stringify(updated));
  };

  const performDeleteChecklistItem = async (id) => {
    try {
      const todayKey = getLocalDateKey();
      const updated = goalChecklist.filter((item) => String(item.id) !== String(id));
      setGoalChecklist(updated);
      await AsyncStorage.setItem('@goal_checklist', JSON.stringify(updated));
      const nextTodayItem = updated.find((item) => item.targetDate === todayKey);
      if (nextTodayItem && Number(nextTodayItem.targetMl) > 0) {
        setIsCustomGoalActive(true);
        setDailyGoal(Number(nextTodayItem.targetMl));
        await AsyncStorage.setItem('@daily_goal', String(nextTodayItem.targetMl));
        await AsyncStorage.setItem('@custom_goal_date_key', todayKey);
      } else {
        await AsyncStorage.removeItem('@custom_goal_date_key');
        setIsCustomGoalActive(false);
        setDailyGoal(recommendedGoalMl);
        await AsyncStorage.setItem('@daily_goal', String(recommendedGoalMl));
      }
    } catch (e) {
      console.log('Error deleting checklist item:', e);
    }
  };

  const handleDeleteChecklistItem = (id) => {
    openConfirmModal(
      'Delete Target',
      'Are you sure you want to remove this target item?',
      () => performDeleteChecklistItem(id)
    );
  };

  const handleSaveVibrationInterval = async () => {
    const val = parsePositiveInt(tempIntervalInput);
    if (val !== null && val >= 10) {
      setVibrationIntervalSeconds(val);
      setTempIntervalInput(String(val));
      await AsyncStorage.setItem('@vibe_interval', val.toString());
      Alert.alert('Saved', `Interval updated to ${val} seconds.`);
      setCurrentScreen('Settings');
    } else {
      Alert.alert('Invalid Number', 'Enter a whole number of at least 10 seconds.');
    }
  };

  const handleResetTodayIntake = () => {
    openConfirmModal(
      "Reset Today's Cups",
      'Reset today’s logged cups and active snooze timer back to 0?',
      async () => {
        const todayKey = getLocalDateKey();
        setCurrentIntake(0);
        setSnoozeUntil(null);
        setSnoozeMinutesApplied(0);
        setRemainingSnoozeSec(0);
        stopVibrationLoop();
        await AsyncStorage.setItem('@current_intake', '0');
        await AsyncStorage.removeItem('@snooze_until');
        const resetChecklist = goalChecklist.map((item) =>
          item.targetDate === todayKey
            ? { ...item, status: 'Not Yet', manualOverride: false, createdAt: Date.now() }
            : item
        );
        setGoalChecklist(resetChecklist);
        await AsyncStorage.setItem('@goal_checklist', JSON.stringify(resetChecklist));
      }
    );
  };

  const toggleTheme = async (mode) => {
    setThemeMode(mode);
    await AsyncStorage.setItem('@theme_mode', mode);
  };

  const formatCountdown = (totalSec) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) {
      return `${hrs}h ${mins}m ${secs < 10 ? '0' : ''}${secs}s`;
    }
    return `${mins}m ${secs < 10 ? '0' : ''}${secs}s`;
  };

  const todayKey = getLocalDateKey();
  const totalGlassesGoal = Math.max(1, Math.ceil(dailyGoal / GLASS_ML));
  const currentGlasses = Math.floor(currentIntake / GLASS_ML);
  const progressPercent =
    dailyGoal > 0 ? Math.min(Math.round((currentIntake / dailyGoal) * 100), 100) : 0;
  const isGoalComplete = currentIntake >= dailyGoal;
  const isSnoozedNow = snoozeUntil !== null && remainingSnoozeSec > 0;
  const isOcean = themeMode === 'ocean';

  const currentBg = isOcean ? '#072227' : '#EAF8FC';
  const cardBg = isOcean ? '#0E343B' : '#FFFFFF';
  const surfaceSoftBg = isOcean ? '#09282E' : '#DDF3FA';
  const textColor = isOcean ? '#F0FDFA' : '#083344';
  const subTextColor = isOcean ? '#86C5CF' : '#3B6E80';
  const borderColor = isOcean ? '#1B525C' : '#BAE6FD';
  const navBg = isOcean ? '#09282E' : '#FFFFFF';

  const renderUnitSelector = (selectedUnit, onSelectUnit) => (
    <View style={[styles.unitToggleContainer, { backgroundColor: surfaceSoftBg, borderColor }]}>
      <TouchableOpacity
        activeOpacity={0.85}
        style={[
          styles.unitToggleBtn,
          selectedUnit === 'cups' && { backgroundColor: '#0284C7' },
        ]}
        onPress={() => onSelectUnit('cups')}
      >
        <Text
          style={[
            styles.unitToggleText,
            { color: selectedUnit === 'cups' ? '#FFFFFF' : textColor },
          ]}
        >
          Cups (1 cup = 250 ml)
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        activeOpacity={0.85}
        style={[
          styles.unitToggleBtn,
          selectedUnit === 'ml' && { backgroundColor: '#0284C7' },
        ]}
        onPress={() => onSelectUnit('ml')}
      >
        <Text
          style={[
            styles.unitToggleText,
            { color: selectedUnit === 'ml' ? '#FFFFFF' : textColor },
          ]}
        >
          ml (Milliliters)
        </Text>
      </TouchableOpacity>
    </View>
  );

  const renderHome = () => (
    <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      <View style={styles.headerContainer}>
        <View>
          <View style={styles.brandRow}>
            <View style={{ marginRight: 8 }}>
              <DropletIcon color="#0284C7" size={22} />
            </View>
            <Text style={[styles.appTitle, { color: textColor }]}>TUBIG TIME</Text>
          </View>
          <Text style={[styles.headerSubtitle, { color: subTextColor }]}>
            Stay cool, drink your cups
          </Text>
        </View>
        <TouchableOpacity
          activeOpacity={0.8}
          style={[styles.refreshPillBtn, { backgroundColor: cardBg, borderColor }]}
          onPress={checkWeatherAndSetupHeatAlert}
        >
          <View style={{ marginRight: 5 }}>
            <RefreshIcon color={textColor} size={13} />
          </View>
          <Text style={[styles.refreshPillText, { color: textColor }]}>
            {isRefreshingWeather ? 'Checking' : 'Temp'}
          </Text>
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.weatherCard,
          isGoalComplete
            ? styles.weatherCardDone
            : temperature !== null && temperature >= 31
            ? styles.weatherCardSunHot
            : temperature !== null && temperature >= 27
            ? styles.weatherCardWarm
            : styles.weatherCardCoolFresh,
        ]}
      >
        <View style={styles.weatherTopRow}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={styles.weatherEyebrow}>CURRENT WEATHER</Text>
            <Text style={styles.weatherHeading}>{weatherConditionLabel}</Text>
          </View>
          <View style={styles.tempBubble}>
            <Text style={styles.tempBubbleVal}>
              {temperature !== null ? `${temperature}°C` : '--°C'}
            </Text>
          </View>
        </View>
        <Text style={styles.weatherBodyCopy}>
          {isGoalComplete
            ? 'All cups done for today. Nice work!'
            : hydrationGuidelineText}
        </Text>
        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.exactGlassBanner}
          onPress={() => setCurrentScreen('SetGoal')}
        >
          <View style={{ marginRight: 8 }}>
            <DropletIcon color="#FFFFFF" size={16} />
          </View>
          <Text style={styles.exactGlassBannerText}>
            {isGoalComplete
              ? `Done: ${currentGlasses} Cups (${currentIntake} ml)`
              : `Weather Advice: ${recommendedGlasses} Cups (${recommendedGoalMl} ml)`}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.quickCardsRow}>
        <TouchableOpacity
          activeOpacity={0.85}
          style={[styles.quickCardAqua, styles.softShadow]}
          onPress={() => setCurrentScreen('Record')}
        >
          <View style={styles.cardIconCircle}>
            <PlusIcon color="#FFFFFF" size={20} />
          </View>
          <Text style={styles.quickCardTitle}>Drink Water</Text>
          <Text style={styles.quickCardSub}>+20m pause per cup</Text>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.85}
          style={[styles.quickCardTeal, styles.softShadow]}
          onPress={() => setCurrentScreen('SetGoal')}
        >
          <View style={styles.cardIconCircle}>
            <SunIcon color="#FFFFFF" size={20} />
          </View>
          <Text style={styles.quickCardTitle}>Cup Target</Text>
          <Text style={styles.quickCardSub}>Target & daily checklist</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionTitle, { color: textColor }]}>Today</Text>
        <TouchableOpacity onPress={() => setCurrentScreen('History')} style={styles.historyLinkRow}>
          <Text style={styles.linkText}>History ›</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
        <View style={styles.rowBetween}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={[styles.cardTitle, { color: textColor }]}>Cups Drunk</Text>
            <View
              style={[
                styles.goalModePill,
                {
                  backgroundColor: isCustomGoalActive ? '#CCFBF1' : '#E0F2FE',
                  borderColor: isCustomGoalActive ? '#14B8A6' : '#0284C7',
                },
              ]}
            >
              <Text
                style={[
                  styles.goalModePillText,
                  { color: isCustomGoalActive ? '#0F766E' : '#0369A1' },
                ]}
              >
                {isCustomGoalActive ? 'Custom Target' : 'Weather Target'}
              </Text>
            </View>
          </View>
          <Text style={styles.percentBadge}>{progressPercent}%</Text>
        </View>
        <View style={styles.meterBigRow}>
          <Text style={styles.meterCurrent}>{currentGlasses}</Text>
          <Text style={[styles.meterGoal, { color: subTextColor }]}>
            / {totalGlassesGoal} cups ({currentIntake} ml / {dailyGoal} ml)
          </Text>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: surfaceSoftBg }]}>
          <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
        </View>
      </View>
    </ScrollView>
  );

  const renderScreenHeader = (title, targetBackScreen = 'Home', rightElement = null, customBackAction = null) => (
    <View style={styles.screenHeaderRow}>
      <TouchableOpacity
        activeOpacity={0.8}
        style={[styles.backBtn, { backgroundColor: cardBg, borderColor }]}
        onPress={customBackAction || (() => setCurrentScreen(targetBackScreen))}
      >
        <BackArrowIcon color={textColor} size={18} />
      </TouchableOpacity>
      <Text style={[styles.screenTitle, { color: textColor, flex: 1 }]}>{title}</Text>
      {rightElement}
    </View>
  );

  const renderRecord = () => {
    const parsedDrinkRaw = parsePositiveInt(drinkCustomInput);
    const computedDrinkMl =
      parsedDrinkRaw !== null
        ? drinkUnit === 'cups'
          ? parsedDrinkRaw * GLASS_ML
          : parsedDrinkRaw
        : null;
    const computedDrinkSnoozeMins =
      computedDrinkMl !== null
        ? Math.round((computedDrinkMl / GLASS_ML) * SNOOZE_MINUTES_PER_GLASS)
        : 0;

    return (
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { backgroundColor: currentBg }]}
        showsVerticalScrollIndicator={false}
      >
        {renderScreenHeader('Drink Water', 'Home')}
        <Text style={[styles.helperText, { color: subTextColor }]}>
          Every cup (250 ml) adds +20 minutes to your pause timer (1 cup = +20m, 2 cups = +40m, 3 cups = +60m).
        </Text>
        <View style={styles.presetRow}>
          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.glassChoiceCard, { backgroundColor: cardBg, borderColor: '#0284C7' }]}
            onPress={() => handleRecordIntake(250)}
          >
            <View style={{ marginBottom: 8 }}>
              <DropletIcon color="#0284C7" size={26} />
            </View>
            <Text style={styles.choiceMain}>1 Cup (250 ml)</Text>
            <Text style={[styles.choiceSnooze, { color: subTextColor }]}>+20m pause</Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.glassChoiceCard, { backgroundColor: cardBg, borderColor: '#0D9488' }]}
            onPress={() => handleRecordIntake(500)}
          >
            <View style={{ flexDirection: 'row', marginBottom: 8 }}>
              <DropletIcon color="#0D9488" size={24} />
              <View style={{ width: 6 }} />
              <DropletIcon color="#0D9488" size={24} />
            </View>
            <Text style={[styles.choiceMain, { color: '#0D9488' }]}>2 Cups (500 ml)</Text>
            <Text style={[styles.choiceSnooze, { color: subTextColor }]}>+40m pause</Text>
          </TouchableOpacity>
        </View>
        <View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
          <Text style={[styles.inputLabel, { color: textColor }]}>
            Choose unit to log:
          </Text>
          {renderUnitSelector(drinkUnit, (unit) => {
            setDrinkUnit(unit);
            setDrinkCustomInput('');
          })}
          <Text style={[styles.inputLabel, { color: textColor }]}>
            {drinkUnit === 'cups'
              ? 'Number of cups (1 cup = 250 ml)'
              : 'Amount in ml (250 ml = 1 cup)'}
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: surfaceSoftBg,
                color: textColor,
                borderColor,
                marginBottom: computedDrinkMl !== null ? 8 : 12,
              },
            ]}
            placeholder={drinkUnit === 'cups' ? 'e.g. 1, 2, or 3' : 'e.g. 250 or 500'}
            placeholderTextColor={subTextColor}
            keyboardType="number-pad"
            value={drinkCustomInput}
            onChangeText={(txt) => setDrinkCustomInput(txt.replace(/[^0-9]/g, ''))}
          />
          {computedDrinkMl !== null && (
            <View style={[styles.glassPreviewBox, { backgroundColor: surfaceSoftBg, borderColor }]}>
              <DropletIcon color="#0284C7" size={16} />
              <Text style={[styles.glassPreviewText, { color: textColor, flex: 1 }]}>
                Katumbas:{' '}
                <Text style={styles.glassPreviewHighlight}>
                  {drinkUnit === 'cups'
                    ? `${computedDrinkMl} ml`
                    : formatGlassesCount(computedDrinkMl)}
                </Text>
                {computedDrinkSnoozeMins > 0 ? ` (+${computedDrinkSnoozeMins}m pause)` : ''}
              </Text>
            </View>
          )}
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.primaryBtn}
            onPress={() => {
              if (computedDrinkMl !== null && computedDrinkMl > 0) {
                handleRecordIntake(computedDrinkMl);
                setDrinkCustomInput('');
              } else {
                Alert.alert(
                  'Invalid Amount',
                  drinkUnit === 'cups'
                    ? 'Type a valid whole number of cups greater than 0.'
                    : 'Type a valid whole ml number greater than 0.'
                );
              }
            }}
          >
            <Text style={styles.primaryBtnText}>
              {drinkUnit === 'cups' ? 'Save Cups' : 'Save Drink'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  };

  const renderGoal = () => {
    const parsedGoalRaw = parsePositiveInt(goalCustomInput);
    const computedGoalMl =
      parsedGoalRaw !== null
        ? goalUnit === 'cups'
          ? parsedGoalRaw * GLASS_ML
          : parsedGoalRaw
        : null;
    const hasValidGoalPreview = computedGoalMl !== null && computedGoalMl > 0;
    const previewConvertedText = hasValidGoalPreview
      ? goalUnit === 'cups'
        ? `${computedGoalMl} ml (${formatGlassesCount(computedGoalMl)})`
        : `${formatGlassesCount(computedGoalMl)} (${computedGoalMl} ml)`
      : '';

    const filteredChecklist = goalChecklist.filter((item) => {
      if (checklistFilter === 'today') return item.targetDate === todayKey;
      if (checklistFilter === 'past') return item.targetDate < todayKey;
      return true;
    });

    return (
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { backgroundColor: currentBg }]}
        showsVerticalScrollIndicator={false}
      >
        {renderScreenHeader('Cup Target', 'Home')}
        <View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
          <View style={[styles.rowBetween, { marginBottom: 8 }]}>
            <Text style={[styles.cardTitle, { color: textColor }]}>Active Daily Target</Text>
            <View
              style={[
                styles.goalModePill,
                {
                  backgroundColor: isCustomGoalActive ? '#CCFBF1' : '#E0F2FE',
                  borderColor: isCustomGoalActive ? '#14B8A6' : '#0284C7',
                },
              ]}
            >
              <Text
                style={[
                  styles.goalModePillText,
                  { color: isCustomGoalActive ? '#0F766E' : '#0369A1' },
                ]}
              >
                {isCustomGoalActive ? 'Custom Target' : 'Weather Target'}
              </Text>
            </View>
          </View>
          <Text style={[styles.helperText, { color: subTextColor, marginBottom: isCustomGoalActive ? 10 : 0 }]}>
            Current Goal: {formatGlassesCount(dailyGoal)} ({dailyGoal} ml) • Weather Advice: {recommendedGlasses} cups ({recommendedGoalMl} ml)
          </Text>
          {isCustomGoalActive && (
            <TouchableOpacity
              activeOpacity={0.85}
              style={[styles.secondaryOutlineBtn, { backgroundColor: surfaceSoftBg, borderColor: '#0284C7' }]}
              onPress={handleUseWeatherRecommendedGoal}
            >
              <Text style={styles.secondaryOutlineBtnText}>
                Use Weather Recommended ({recommendedGlasses} cups / {recommendedGoalMl} ml)
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
          <Text style={[styles.inputLabel, { color: textColor }]}>
            Choose unit for today ({formatDisplayDate(todayKey)}):
          </Text>
          {renderUnitSelector(goalUnit, (unit) => {
            setGoalUnit(unit);
            setGoalCustomInput('');
          })}
          <Text style={[styles.inputLabel, { color: textColor }]}>
            {goalUnit === 'cups'
              ? `Target number of cups (1 cup = ${GLASS_ML} ml)`
              : `Target amount in ml (1 cup = ${GLASS_ML} ml)`}
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: surfaceSoftBg,
                color: textColor,
                borderColor,
                marginBottom: hasValidGoalPreview ? 8 : 12,
              },
            ]}
            placeholder={goalUnit === 'cups' ? 'e.g. 1, 2, or 8' : 'e.g. 250 or 2000'}
            placeholderTextColor={subTextColor}
            keyboardType="number-pad"
            value={goalCustomInput}
            onChangeText={(txt) => setGoalCustomInput(txt.replace(/[^0-9]/g, ''))}
          />
          {hasValidGoalPreview && (
            <View style={[styles.glassPreviewBox, { backgroundColor: surfaceSoftBg, borderColor }]}>
              <DropletIcon color="#0284C7" size={16} />
              <Text style={[styles.glassPreviewText, { color: textColor }]}>
                Katumbas: <Text style={styles.glassPreviewHighlight}>{previewConvertedText}</Text>
              </Text>
            </View>
          )}
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.tealBtn}
            onPress={() => {
              if (hasValidGoalPreview) {
                handleSaveGoal(computedGoalMl);
                setGoalCustomInput('');
              } else {
                Alert.alert(
                  'Invalid Target',
                  goalUnit === 'cups'
                    ? 'Type a valid whole number of cups greater than 0.'
                    : 'Type a valid whole ml target greater than 0.'
                );
              }
            }}
          >
            <Text style={styles.primaryBtnText}>Save Target to Checklist</Text>
          </TouchableOpacity>
        </View>
        <View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
          <View style={[styles.rowBetween, { marginBottom: 6 }]}>
            <Text style={[styles.cardTitle, { color: textColor }]}>Target Checklist</Text>
            <View style={styles.filterTabsRow}>
              {[
                { key: 'all', label: 'All' },
                { key: 'today', label: 'Today' },
                { key: 'past', label: 'Past' },
              ].map((tab) => {
                const active = checklistFilter === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    style={[
                      styles.filterTabBtn,
                      {
                        backgroundColor: active ? '#0284C7' : surfaceSoftBg,
                        borderColor,
                      },
                    ]}
                    onPress={() => setChecklistFilter(tab.key)}
                  >
                    <Text
                      style={{
                        color: active ? '#FFFFFF' : textColor,
                        fontSize: 11,
                        fontWeight: '800',
                      }}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
          <Text style={[styles.helperText, { color: subTextColor, marginBottom: 10 }]}>
            Green means drank on its date; red means not yet drank. Past dates lock and cannot be marked drank.
          </Text>
          {filteredChecklist.length === 0 ? (
            <Text style={[styles.helperText, { color: subTextColor, marginBottom: 0 }]}>
              No target items found in this view.
            </Text>
          ) : (
            filteredChecklist.map((item) => {
              const isPastDate = item.targetDate < todayKey;
              const isDrank = item.status === 'Drank';
              const badgeBg = isPastDate ? '#64748B' : isDrank ? '#16A34A' : '#DC2626';
              const badgeLabel = isPastDate ? 'Missed (Locked)' : isDrank ? 'Drank' : 'Not Yet';
              const displayLabel =
                item.label.includes('cup') || item.label.includes('glass')
                  ? item.label
                  : `${item.label} (${formatGlassesCount(item.targetMl)})`;
              return (
                <View
                  key={item.id}
                  style={[styles.checklistRow, { backgroundColor: surfaceSoftBg, borderColor }]}
                >
                  <View style={{ flex: 1, marginRight: 10 }}>
                    <Text
                      style={[
                        styles.checklistText,
                        { color: textColor },
                        isDrank && styles.doneText,
                      ]}
                    >
                      {displayLabel}
                    </Text>
                    <Text style={[styles.checklistDateText, { color: subTextColor }]}>
                      Date: {formatDisplayDate(item.targetDate)}
                    </Text>
                    <TouchableOpacity
                      activeOpacity={isPastDate ? 1 : 0.85}
                      style={[styles.statusChip, { backgroundColor: badgeBg }]}
                      onPress={() => handleToggleChecklistItem(item)}
                    >
                      <Text style={styles.statusChipText}>{badgeLabel}</Text>
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity
                    style={styles.removeBtn}
                    onPress={() => handleDeleteChecklistItem(item.id)}
                  >
                    <Text style={styles.removeBtnText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    );
  };

  const renderHistory = () => {
    const groupedHistory = history.reduce((acc, item) => {
      if (!acc[item.date]) acc[item.date] = [];
      acc[item.date].push(item);
      return acc;
    }, {});
    const todayStr = new Date().toLocaleDateString();
    const isAllSelected = history.length > 0 && selectedHistoryIds.length === history.length;

    return (
      <View style={[styles.screenContainer, { backgroundColor: currentBg }]}>
        {renderScreenHeader(
          isHistorySelectionMode ? `${selectedHistoryIds.length} Selected` : 'History',
          'Home',
          isHistorySelectionMode && history.length > 0 ? (
            <View style={styles.historyActionHeaderRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                style={[styles.selectAllBtn, { backgroundColor: surfaceSoftBg, borderColor: '#0284C7' }]}
                onPress={handleToggleSelectAllHistory}
              >
                <Text style={styles.selectAllBtnText}>
                  {isAllSelected ? 'Deselect All' : 'Select All'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.8}
                style={[
                  styles.removeBtn,
                  selectedHistoryIds.length === 0 && { opacity: 0.45 },
                ]}
                disabled={selectedHistoryIds.length === 0}
                onPress={handleDeleteSelectedHistory}
              >
                <Text style={styles.removeBtnText}>
                  Delete ({selectedHistoryIds.length})
                </Text>
              </TouchableOpacity>
            </View>
          ) : null,
          isHistorySelectionMode ? exitHistorySelectionMode : null
        )}

        {history.length > 0 && (
          <Text style={[styles.helperText, { color: subTextColor, marginBottom: 10 }]}>
            {isHistorySelectionMode
              ? 'Tap items to select individually, or use Select All above.'
              : 'Long press any water record to select and delete.'}
          </Text>
        )}

        <ScrollView showsVerticalScrollIndicator={false}>
          {Object.keys(groupedHistory).length === 0 ? (
            <View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
              <Text style={[styles.helperText, { color: subTextColor, textAlign: 'center', marginBottom: 0 }]}>
                No drinks logged yet.
              </Text>
            </View>
          ) : (
            Object.keys(groupedHistory).map((date) => (
              <View key={date} style={{ marginBottom: 14 }}>
                <Text style={styles.dateHeading}>
                  {date === todayStr ? 'Today' : `Date: ${date}`}
                </Text>
                {groupedHistory[date].map((item) => {
                  const isSelected = selectedHistoryIds.includes(String(item.id));
                  return (
                    <TouchableOpacity
                      key={item.id}
                      activeOpacity={0.85}
                      delayLongPress={250}
                      onLongPress={() => handleLongPressHistoryItem(item.id)}
                      onPress={() => {
                        if (isHistorySelectionMode) {
                          toggleHistorySelection(item.id);
                        }
                      }}
                      style={[
                        styles.historyRowCard,
                        {
                          backgroundColor: isSelected ? surfaceSoftBg : cardBg,
                          borderColor: isSelected ? '#0284C7' : borderColor,
                          borderWidth: isSelected ? 2 : 1,
                        },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.historyTitle, { color: textColor }]}>
                          {formatGlassesCount(item.amount)} ({item.amount} ml)
                        </Text>
                        <Text style={[styles.checklistDateText, { color: subTextColor, marginBottom: 0 }]}>
                          {item.time}
                        </Text>
                      </View>

                      {isHistorySelectionMode && (
                        <View
                          style={[
                            styles.selectionCircle,
                            {
                              backgroundColor: isSelected ? '#0284C7' : 'transparent',
                              borderColor: isSelected ? '#0284C7' : subTextColor,
                            },
                          ]}
                        >
                          {isSelected && <Text style={styles.selectionCheck}>✓</Text>}
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))
          )}
        </ScrollView>
      </View>
    );
  };

  const renderReminders = () => (
    <ScrollView
      contentContainerStyle={[styles.scrollContent, { backgroundColor: currentBg }]}
      showsVerticalScrollIndicator={false}
    >
      {renderScreenHeader('Drink Snooze', 'Home')}
      <View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
        <View style={styles.rowBetween}>
          <Text style={[styles.cardTitle, { color: textColor }]}>Vibration Alert</Text>
          <TouchableOpacity
            style={[
              styles.pillToggle,
              { backgroundColor: remindersEnabled ? '#0D9488' : '#64748B' },
            ]}
            onPress={() => setRemindersEnabled(!remindersEnabled)}
          >
            <Text style={styles.pillToggleText}>{remindersEnabled ? 'ON' : 'OFF'}</Text>
          </TouchableOpacity>
        </View>
        <Text style={[styles.helperText, { color: subTextColor, marginTop: 8 }]}>
          Each cup (250 ml) adds +20 minutes to the active pause timer (2 cups = +40m, 3 cups = +60m).
        </Text>
        {isSnoozedNow && (
          <View style={[styles.activeSnoozeBox, { backgroundColor: surfaceSoftBg, borderColor }]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.activeSnoozeText, { color: textColor, flex: 1 }]}>
                Paused ({snoozeMinutesApplied}m total) • Back in {formatCountdown(remainingSnoozeSec)}
              </Text>
              <TouchableOpacity style={styles.removeBtn} onPress={handleCancelSnooze}>
                <Text style={styles.removeBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        <Text style={[styles.inputLabel, { color: textColor, marginTop: 12 }]}>
          Buzz every (seconds, min 10)
        </Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: surfaceSoftBg, color: textColor, borderColor },
          ]}
          value={tempIntervalInput}
          keyboardType="number-pad"
          onChangeText={(txt) => setTempIntervalInput(txt.replace(/[^0-9]/g, ''))}
          placeholder="60"
          placeholderTextColor={subTextColor}
        />
        <TouchableOpacity style={styles.primaryBtn} onPress={handleSaveVibrationInterval}>
          <Text style={styles.primaryBtnText}>Save Interval</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  const renderAbout = () => (
    <ScrollView
      contentContainerStyle={[styles.scrollContent, { backgroundColor: currentBg }]}
      showsVerticalScrollIndicator={false}
    >
      {renderScreenHeader('About', 'Settings')}
      <View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
        <Text style={[styles.cardTitle, { color: textColor, marginBottom: 8 }]}>
          Tungkol sa Tubig Time
        </Text>
        <Text style={[styles.helperText, { color: subTextColor, marginBottom: 10 }]}>
          Ang Tubig Time ay isang pang-araw-araw na gabay sa pag-inom ng tubig na sumusukat sa tamang dami ng cups batay sa temperatura sa iyong lugar. Ang bawat karaniwang cup ay katumbas ng 250 ml para sa malinaw na pagsubaybay.
        </Text>
        <Text style={[styles.helperText, { color: subTextColor, marginBottom: 0 }]}>
          Kapag mainit ang panahon at naka-on ang paalala, bawat cup na naitatala ay nagdaragdag ng 20 minutong pahinga sa vibration alert at pinagsasama ang oras kapag sunod-sunod ang pag-inom.
        </Text>
      </View>
      <View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
        <Text style={[styles.cardTitle, { color: textColor, marginBottom: 6 }]}>
          Pamantayan ng Sukat
        </Text>
        <Text style={[styles.helperText, { color: subTextColor, marginBottom: 0 }]}>
          1 Cup = 250 ml • Pahinga sa Paalala = +20 minuto bawat cup
        </Text>
      </View>
    </ScrollView>
  );

  const renderHelpCenter = () => (
    <ScrollView
      contentContainerStyle={[styles.scrollContent, { backgroundColor: currentBg }]}
      showsVerticalScrollIndicator={false}
    >
      {renderScreenHeader('Help Center', 'Settings')}
      <View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
        <Text style={[styles.cardTitle, { color: textColor, marginBottom: 6 }]}>
          Pagpili ng Cups o ml
        </Text>
        <Text style={[styles.helperText, { color: subTextColor, marginBottom: 0 }]}>
          Sa Drink Water at Cup Target, maaari kang pumili sa pagitan ng Cups (1 cup = 250 ml) o ml bago mag-type ng numero. Awtomatikong ipinapakita ang katumbas na sukat bago mo i-save.
        </Text>
      </View>
      <View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
        <Text style={[styles.cardTitle, { color: textColor, marginBottom: 6 }]}>
          Listahan at Petsa ng Target
        </Text>
        <Text style={[styles.helperText, { color: subTextColor, marginBottom: 0 }]}>
          Makikita sa Cup Target ang mga itinakdang target kasama ang petsa kung kailan ito dapat inumin. Nagiging berde ito kapag nainom na sa tamang araw at pula kapag hindi pa. Kapag lumipas na ang petsa, naka-lock na ito at hindi na maaaring markahang nainom.
        </Text>
      </View>
      <View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
        <Text style={[styles.cardTitle, { color: textColor, marginBottom: 6 }]}>
          Paano Gumagana ang 20-Minutong Snooze
        </Text>
        <Text style={[styles.helperText, { color: subTextColor, marginBottom: 0 }]}>
          Ang pagtatala ng 1 cup (250 ml) ay nagdaragdag ng 20 minuto sa pause timer. Ang 2 cups (500 ml) ay nagdaragdag ng 40 minuto, at patuloy itong nadadagdagan sa bawat cup na ilalagay mo.
        </Text>
      </View>
    </ScrollView>
  );

  const renderSettings = () => (
    <ScrollView
      contentContainerStyle={[styles.scrollContent, { backgroundColor: currentBg }]}
      showsVerticalScrollIndicator={false}
    >
      {renderScreenHeader('Settings', 'Home')}
      <TouchableOpacity
        style={[styles.settingRow, { backgroundColor: cardBg, borderColor }]}
        onPress={() => setModalType('theme')}
      >
        <View style={styles.settingLeftRow}>
          <View style={{ marginRight: 12 }}>
            <DropletIcon color="#0284C7" size={20} />
          </View>
          <View>
            <Text style={[styles.settingLabel, { color: textColor }]}>Water Theme</Text>
            <Text style={[styles.settingSub, { color: subTextColor }]}>
              Pick your water vibe
            </Text>
          </View>
        </View>
        <View style={styles.settingRightRow}>
          <Text style={[styles.settingVal, { color: subTextColor }]}>
            {themeMode === 'aqua' ? 'Soft Aqua' : 'Deep Ocean'}
          </Text>
          <Text style={{ color: subTextColor, fontWeight: '700' }}>›</Text>
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.settingRow, { backgroundColor: cardBg, borderColor }]}
        onPress={() => setCurrentScreen('Reminders')}
      >
        <View style={styles.settingLeftRow}>
          <View style={{ marginRight: 12 }}>
            <ClockIcon color="#0D9488" size={20} />
          </View>
          <View>
            <Text style={[styles.settingLabel, { color: textColor }]}>Drink Snooze</Text>
            <Text style={[styles.settingSub, { color: subTextColor }]}>
              +20m added per cup logged
            </Text>
          </View>
        </View>
        <View style={styles.settingRightRow}>
          <Text style={[styles.settingVal, { color: subTextColor }]}>
            {remindersEnabled ? `${vibrationIntervalSeconds}s` : 'Off'}
          </Text>
          <Text style={{ color: subTextColor, fontWeight: '700' }}>›</Text>
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.settingRow, { backgroundColor: cardBg, borderColor }]}
        onPress={handleResetTodayIntake}
      >
        <View style={styles.settingLeftRow}>
          <View style={{ marginRight: 12 }}>
            <RefreshIcon color="#0284C7" size={18} />
          </View>
          <View>
            <Text style={[styles.settingLabel, { color: textColor }]}>Reset Today's Cups</Text>
            <Text style={[styles.settingSub, { color: subTextColor }]}>
              Start fresh at 0 cups
            </Text>
          </View>
        </View>
        <Text style={[styles.settingVal, { color: '#0284C7' }]}>Reset</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.settingRow, { backgroundColor: cardBg, borderColor }]}
        onPress={() => setCurrentScreen('HelpCenter')}
      >
        <View style={styles.settingLeftRow}>
          <View style={{ marginRight: 12 }}>
            <HelpCircleIcon color="#0D9488" size={20} />
          </View>
          <View>
            <Text style={[styles.settingLabel, { color: textColor }]}>Help Center</Text>
            <Text style={[styles.settingSub, { color: subTextColor }]}>
              Guides and common questions
            </Text>
          </View>
        </View>
        <Text style={{ color: subTextColor, fontWeight: '700' }}>›</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.settingRow, { backgroundColor: cardBg, borderColor }]}
        onPress={() => setCurrentScreen('About')}
      >
        <View style={styles.settingLeftRow}>
          <View style={{ marginRight: 12 }}>
            <InfoIcon color="#0284C7" size={20} />
          </View>
          <View>
            <Text style={[styles.settingLabel, { color: textColor }]}>About</Text>
            <Text style={[styles.settingSub, { color: subTextColor }]}>
              Application details and standards
            </Text>
          </View>
        </View>
        <Text style={{ color: subTextColor, fontWeight: '700' }}>›</Text>
      </TouchableOpacity>
      <Modal visible={modalType !== null} animationType="fade" transparent>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: cardBg, borderColor }]}>
            <Text style={[styles.cardTitle, { color: textColor, marginBottom: 12 }]}>
              Water Theme
            </Text>
            <TouchableOpacity
              style={[
                styles.choiceOption,
                {
                  backgroundColor: themeMode === 'aqua' ? '#0284C7' : surfaceSoftBg,
                  borderColor,
                },
              ]}
              onPress={() => {
                toggleTheme('aqua');
                setModalType(null);
              }}
            >
              <Text
                style={{
                  color: themeMode === 'aqua' ? '#FFFFFF' : textColor,
                  fontWeight: '700',
                }}
              >
                Soft Aqua (Fresh & Bright)
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.choiceOption,
                {
                  backgroundColor: themeMode === 'ocean' ? '#0D9488' : surfaceSoftBg,
                  borderColor,
                },
              ]}
              onPress={() => {
                toggleTheme('ocean');
                setModalType(null);
              }}
            >
              <Text
                style={{
                  color: themeMode === 'ocean' ? '#FFFFFF' : textColor,
                  fontWeight: '700',
                }}
              >
                Deep Ocean (Chill Dark Water)
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.closeModalBtn} onPress={() => setModalType(null)}>
              <Text style={styles.primaryBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );

  return (
    <SafeAreaView style={[styles.mainContainer, { backgroundColor: currentBg }]}>
      <StatusBar
        barStyle={isOcean ? 'light-content' : 'dark-content'}
        backgroundColor={currentBg}
      />
      {currentScreen === 'Home' && renderHome()}
      {currentScreen === 'Record' && renderRecord()}
      {currentScreen === 'SetGoal' && renderGoal()}
      {currentScreen === 'History' && renderHistory()}
      {currentScreen === 'Reminders' && renderReminders()}
      {currentScreen === 'Settings' && renderSettings()}
      {currentScreen === 'About' && renderAbout()}
      {currentScreen === 'HelpCenter' && renderHelpCenter()}

      <Modal visible={confirmDialog.visible} animationType="fade" transparent>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: cardBg, borderColor }]}>
            <Text style={[styles.cardTitle, { color: textColor, marginBottom: 8 }]}>
              {confirmDialog.title}
            </Text>
            <Text style={[styles.helperText, { color: subTextColor, marginBottom: 16 }]}>
              {confirmDialog.message}
            </Text>
            <View style={styles.confirmButtonsRow}>
              <TouchableOpacity
                style={[styles.confirmNoBtn, { backgroundColor: surfaceSoftBg, borderColor }]}
                onPress={closeConfirmModal}
              >
                <Text style={[styles.confirmNoText, { color: textColor }]}>No</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmYesBtn}
                onPress={async () => {
                  const action = confirmDialog.onConfirm;
                  closeConfirmModal();
                  if (action) await action();
                }}
              >
                <Text style={styles.confirmYesText}>Yes</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <View style={[styles.bottomNav, { backgroundColor: navBg, borderTopColor: borderColor }]}>
        <TouchableOpacity style={styles.navBtn} onPress={() => setCurrentScreen('Home')}>
          <DropletIcon
            color={currentScreen === 'Home' ? '#0284C7' : subTextColor}
            size={20}
          />
          <Text
            style={[
              styles.navLabel,
              { color: currentScreen === 'Home' ? '#0284C7' : subTextColor },
            ]}
          >
            Home
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.centerDropBtnWrap}
          onPress={() => setCurrentScreen('Record')}
        >
          <View style={styles.centerDropBtn}>
            <PlusIcon color="#FFFFFF" size={26} />
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navBtn} onPress={() => setCurrentScreen('Settings')}>
          <GearIcon
            color={
              currentScreen === 'Settings' ||
              currentScreen === 'About' ||
              currentScreen === 'HelpCenter'
                ? '#0284C7'
                : subTextColor
            }
            size={20}
          />
          <Text
            style={[
              styles.navLabel,
              {
                color:
                  currentScreen === 'Settings' ||
                  currentScreen === 'About' ||
                  currentScreen === 'HelpCenter'
                    ? '#0284C7'
                    : subTextColor,
              },
            ]}
          >
            Settings
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 96,
  },
  screenContainer: {
    flex: 1,
    padding: 18,
    paddingBottom: 92,
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 14,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  appTitle: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  refreshPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  refreshPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  weatherCard: {
    borderRadius: 26,
    padding: 18,
    marginBottom: 14,
  },
  weatherCardCoolFresh: {
    backgroundColor: '#0284C7',
  },
  weatherCardWarm: {
    backgroundColor: '#0D9488',
  },
  weatherCardSunHot: {
    backgroundColor: '#D97706',
  },
  weatherCardDone: {
    backgroundColor: '#059669',
  },
  weatherTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  weatherEyebrow: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  weatherHeading: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
    marginTop: 2,
  },
  tempBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
  },
  tempBubbleVal: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
  },
  weatherBodyCopy: {
    color: '#F0F9FF',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
    marginBottom: 12,
  },
  exactGlassBanner: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 16,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exactGlassBannerText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  quickCardsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  quickCardAqua: {
    width: '48.3%',
    backgroundColor: '#0EA5E9',
    borderRadius: 24,
    padding: 16,
  },
  quickCardTeal: {
    width: '48.3%',
    backgroundColor: '#14B8A6',
    borderRadius: 24,
    padding: 16,
  },
  cardIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.22)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  quickCardTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  quickCardSub: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 11,
    marginTop: 3,
    fontWeight: '600',
  },
  softShadow: {
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 3,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  historyLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  linkText: {
    color: '#0284C7',
    fontSize: 13,
    fontWeight: '700',
  },
  card: {
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  goalModePill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  goalModePillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  percentBadge: {
    color: '#0284C7',
    fontSize: 15,
    fontWeight: '900',
  },
  meterBigRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 10,
    marginBottom: 10,
  },
  meterCurrent: {
    color: '#0284C7',
    fontSize: 32,
    fontWeight: '900',
    marginRight: 6,
  },
  meterGoal: {
    fontSize: 13,
    fontWeight: '600',
  },
  progressTrack: {
    height: 12,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#0EA5E9',
    borderRadius: 999,
  },
  screenHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 16,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  screenTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  helperText: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  presetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  glassChoiceCard: {
    width: '48.3%',
    borderRadius: 22,
    borderWidth: 2,
    padding: 16,
    alignItems: 'center',
  },
  choiceMain: {
    color: '#0284C7',
    fontSize: 15,
    fontWeight: '800',
  },
  choiceSnooze: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  unitToggleContainer: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 14,
    padding: 4,
    marginBottom: 12,
    gap: 6,
  },
  unitToggleBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  unitToggleText: {
    fontSize: 12,
    fontWeight: '800',
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 12,
  },
  glassPreviewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    gap: 8,
  },
  glassPreviewText: {
    fontSize: 13,
    fontWeight: '700',
  },
  glassPreviewHighlight: {
    color: '#0284C7',
    fontWeight: '900',
  },
  secondaryOutlineBtn: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  secondaryOutlineBtnText: {
    color: '#0284C7',
    fontSize: 12,
    fontWeight: '800',
  },
  primaryBtn: {
    backgroundColor: '#0284C7',
    borderRadius: 16,
    paddingVertical: 13,
    alignItems: 'center',
  },
  tealBtn: {
    backgroundColor: '#0D9488',
    borderRadius: 16,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  dateHeading: {
    color: '#0284C7',
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 8,
  },
  historyActionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectAllBtn: {
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
  },
  selectAllBtnText: {
    color: '#0284C7',
    fontSize: 12,
    fontWeight: '800',
  },
  historyRowCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 18,
    padding: 14,
    marginBottom: 8,
  },
  historyTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  selectionCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },
  selectionCheck: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  pillToggle: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  pillToggleText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  activeSnoozeBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    marginTop: 8,
  },
  activeSnoozeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  filterTabsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  filterTabBtn: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  checklistRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    marginBottom: 8,
  },
  checklistText: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  checklistDateText: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  doneText: {
    textDecorationLine: 'line-through',
    opacity: 0.75,
  },
  statusChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusChipText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  removeBtn: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  removeBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    marginBottom: 10,
  },
  settingLeftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  settingSub: {
    fontSize: 12,
    marginTop: 2,
  },
  settingVal: {
    fontSize: 13,
    fontWeight: '700',
    marginRight: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 20,
  },
  confirmButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  confirmNoBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  confirmNoText: {
    fontSize: 14,
    fontWeight: '800',
  },
  confirmYesBtn: {
    flex: 1,
    backgroundColor: '#EF4444',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  confirmYesText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  choiceOption: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    alignItems: 'center',
  },
  closeModalBtn: {
    backgroundColor: '#64748B',
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 6,
  },
  bottomNav: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 72,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  navBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 72,
  },
  navLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4,
  },
  centerDropBtnWrap: {
    top: -16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerDropBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#0EA5E9',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
  },
});