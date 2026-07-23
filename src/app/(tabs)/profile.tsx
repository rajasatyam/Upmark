import { useState } from 'react';
import { Alert, View } from 'react-native';
import { router } from 'expo-router';
import { BadgeCheck, BookOpen, Palette, Settings, UserRound } from 'lucide-react-native';
import { useAttendance, useProfile } from '@/hooks/queries';
import { authService } from '@/services/auth/session';
import { useAppTheme } from '@/theme/useAppTheme';
import {
  Button,
  Card,
  EmptyState,
  Label,
  RowLink,
  Screen,
  Section,
  SyncStatus,
} from '@/components/ui';

export default function Profile() {
  const query = useProfile();
  const { selected } = useAttendance();
  const { colors } = useAppTheme();
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState('');
  const profile = query.data;
  function logout() {
    Alert.alert(
      'Sign out of UpMark?',
      'Your saved attendance and credentials will be removed from this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign out',
          style: 'destructive',
          onPress: () => {
            setLoggingOut(true);
            void authService
              .logout()
              .catch(() => setError('Could not finish signing out. Please try again.'))
              .finally(() => setLoggingOut(false));
          },
        },
      ],
    );
  }
  const fields = (items: [string, string | undefined][]) => (
    <Card>
      {items.map(([label, value]) => (
        <View key={label} style={{ paddingVertical: 9 }}>
          <Label size={10} muted weight="600" style={{ letterSpacing: 1 }}>
            {label.toUpperCase()}
          </Label>
          <Label size={14}>{value?.trim() || 'Not supplied'}</Label>
        </View>
      ))}
    </Card>
  );
  return (
    <Screen
      title="Your profile"
      subtitle="The person behind the progress"
      refreshing={query.isFetching && !!query.data}
      onRefresh={() => {
        void query.refetch();
      }}
    >
      <SyncStatus
        updatedAt={query.dataUpdatedAt}
        fetching={query.isFetching}
        error={query.error}
        retry={() => {
          void query.refetch();
        }}
      />
      {profile ? (
        <>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 15 }}>
            <View
              style={{
                width: 56,
                height: 56,
                backgroundColor: colors.accentSoft,
                borderRadius: 18,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <UserRound color={colors.accent} size={26} />
            </View>
            <View style={{ flex: 1 }}>
              <Label size={19} weight="700">
                {profile.fullName || 'Student'}
              </Label>
              <Label muted size={12}>
                {profile.collegeEmail || profile.rollNumber}
              </Label>
            </View>
          </Card>
          <Section title="Personal information">
            {fields([
              ['Full name', profile.fullName],
              ['Roll number', profile.rollNumber],
              ['Date of birth', profile.dob],
              ['Email', profile.collegeEmail],
              ['Contact number', profile.contactNumber],
            ])}
          </Section>
          <Section title="Academic details">
            {fields([
              ['Course', selected?.courseName],
              ['Batch', selected?.batchName],
              ['Semester', selected?.name ?? profile.semester],
              ['Section', profile.section],
              ['Admission number', profile.admissionNumber],
            ])}
          </Section>
          <Section title="Family details">
            {fields([
              ["Father's name", profile.fatherName],
              ["Mother's name", profile.motherName],
              ['Parent contact', profile.parentMobileNumber],
              ['Address', profile.address],
            ])}
          </Section>
        </>
      ) : (
        <EmptyState
          title={query.isPending ? 'Loading profile' : 'Profile unavailable'}
          detail={query.error?.message ?? 'Getting your profile details from ERP.'}
          loading={query.isPending}
          retry={
            query.error
              ? () => {
                  void query.refetch();
                }
              : undefined
          }
        />
      )}
      <Section title="More from UpMark">
        <Card style={{ paddingVertical: 4 }}>
          <RowLink
            title="E-Identity"
            detail="Your scannable student barcode"
            icon={<BadgeCheck size={21} color={colors.accent} />}
            onPress={() => router.push('/identity')}
          />
          <RowLink
            title="Assignments"
            detail="College assignment information"
            icon={<BookOpen size={21} color={colors.violet} />}
            onPress={() => router.push('/assignments')}
          />
          <RowLink
            title="Appearance & widgets"
            detail="Make UpMark yours"
            icon={<Palette size={21} color={colors.accent} />}
            onPress={() => router.push('/customize')}
          />
          <RowLink
            title="Settings"
            detail="Theme, updates and account"
            icon={<Settings size={21} color={colors.muted} />}
            onPress={() => router.push('/settings')}
          />
        </Card>
      </Section>
      <Button title="Sign out" variant="danger" loading={loggingOut} onPress={logout} />
      {error && <Label color={colors.danger}>{error}</Label>}
      <Label size={10} muted style={{ textAlign: 'center' }}>
        Designed & developed by Big Data Centre of Excellence
      </Label>
    </Screen>
  );
}
