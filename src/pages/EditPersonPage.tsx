import React, { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, Navigate, useNavigate, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Breadcrumbs from '@mui/material/Breadcrumbs';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import MuiAvatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select, { type SelectChangeEvent } from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { resolveRailsBlobUrl } from '../api/assetUrls';
import {
  fetchPerson,
  personDisplayName,
  updatePerson,
  type PersonDetail,
  type PersonUpdateInput,
} from '../api/personApi';
import { PersonProfileShell } from '../components/PersonProfileShell';
import { PlaceAutocomplete } from '../components/PlaceAutocomplete';
import { SettlementMapPicker } from '../components/SettlementMapPicker';
import type { PlaceSuggestion } from '../lib/placeGeocode';
import {
  extractGenealogyYear,
  findChildBornBeforeParent,
  findParentBornAfterChild,
  isDateAfterToday,
  isDateBefore,
  isDeathDateBeforeBirth,
  todayIsoDate,
} from '../lib/genealogyDateFormat';
import { buildFamilyTreeHref } from '../lib/familyChartNavigation';
import { resolvePlaceCoordinates } from '../lib/placeGeocode';
import { SessionLoading } from '../components/SessionLoading';
import { ValidationSnackbar } from '../components/ValidationSnackbar';
import { useAuth } from '../auth/AuthContext';

function isoToDateInput(iso: string | null | undefined): string {
  if (!iso) {
    return '';
  }
  return iso.length >= 10 ? iso.slice(0, 10) : '';
}

function personInitials(person: { first_name: string; last_name: string | null }): string {
  const firstName = person.first_name.trim();
  const lastName = person.last_name?.trim();
  if (firstName && lastName) {
    return (firstName[0] + lastName[0]).toUpperCase();
  }
  if (firstName.length >= 2) {
    return firstName.slice(0, 2).toUpperCase();
  }
  return firstName.slice(0, 1).toUpperCase() || '?';
}

const GENDERS: { value: string; label: string }[] = [
  { value: 'male', label: 'Мужской' },
  { value: 'female', label: 'Женский' },
];

const LOCATION_HELPER =
  'Выберите населённый пункт из списка или кликните по карте ниже. Координаты для общей карты подставляются автоматически.';

type EditPersonTab = 'general' | 'birth' | 'death' | 'marriage';

const EDIT_PERSON_TABS: { value: EditPersonTab; label: string }[] = [
  { value: 'general', label: 'Основное' },
  { value: 'marriage', label: 'Брак' },
  { value: 'birth', label: 'Рождение' },
  { value: 'death', label: 'Смерть' },
];

export function EditPersonPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<EditPersonTab>('general');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState('male');
  const [bio, setBio] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [dateOfDeath, setDateOfDeath] = useState('');
  const [birthYearOnly, setBirthYearOnly] = useState(false);
  const [deathYearOnly, setDeathYearOnly] = useState(false);
  const [deathUnknown, setDeathUnknown] = useState(false);
  const [birthYearInput, setBirthYearInput] = useState('');
  const [deathYearInput, setDeathYearInput] = useState('');

  const [birthPlace, setBirthPlace] = useState<PlaceSuggestion | null>(null);
  const [birthInput, setBirthInput] = useState('');
  const [deathPlace, setDeathPlace] = useState<PlaceSuggestion | null>(null);
  const [deathInput, setDeathInput] = useState('');
  const [marriageDates, setMarriageDates] = useState<Record<number, string>>({});

  const [personRecord, setPersonRecord] = useState<PersonDetail | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);

  useEffect(() => {
    if (!id) {
      setLoadError('По такому id не найдена персона');
      setLoading(false);
      return;
    }
    let cancelled = false;
    setActiveTab('general');
    setLoading(true);
    setLoadError(null);
    fetchPerson(id)
      .then((p) => {
        if (cancelled) {
          return;
        }
        setPersonRecord(p);
        setDisplayName(personDisplayName(p));
        setMarriageDates(
          Object.fromEntries(
            p.partners.map((partner) => [
              partner.partnership_id,
              isoToDateInput(partner.date_started),
            ]),
          ),
        );
        setFirstName(p.first_name);
        setLastName(p.last_name ?? '');
        setGender(p.gender);
        setBio(p.bio ?? '');
        setBirthYearOnly(Boolean(p.birth_date_year_only));
        setDeathUnknown(Boolean(p.death_date_unknown));
        setDeathYearOnly(Boolean(p.death_date_year_only) && !p.death_date_unknown);
        setDateOfBirth(isoToDateInput(p.date_of_birth));
        setDateOfDeath(p.death_date_unknown ? '' : isoToDateInput(p.date_of_death));
        setBirthYearInput(extractGenealogyYear(p.date_of_birth ?? '') ?? '');
        setDeathYearInput(
          p.death_date_unknown ? '' : (extractGenealogyYear(p.date_of_death ?? '') ?? ''),
        );

        const bLabel = p.location_of_birth ?? '';
        setBirthInput(bLabel);
        if (bLabel && p.birth_latitude != null && p.birth_longitude != null) {
          setBirthPlace({
            id: 'persisted-birth',
            label: bLabel,
            lat: p.birth_latitude,
            lng: p.birth_longitude,
          });
        } else {
          setBirthPlace(null);
        }

        const dLabel = p.location_of_death ?? '';
        setDeathInput(dLabel);
        if (dLabel && p.death_latitude != null && p.death_longitude != null) {
          setDeathPlace({
            id: 'persisted-death',
            label: dLabel,
            lat: p.death_latitude,
            lng: p.death_longitude,
          });
        } else {
          setDeathPlace(null);
        }

        setAvatarUrl(p.avatar_url ?? null);
        setRemoveAvatar(false);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setLoadError(e instanceof Error ? e.message : 'Не удалось загрузить персону');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    return () => {
      if (avatarPreview) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

  const profileForShell = useMemo((): PersonDetail | null => {
    if (!personRecord) {
      return null;
    }
    return {
      ...personRecord,
      first_name: firstName,
      last_name: lastName.trim() ? lastName : null,
      avatar_url:
        avatarPreview ??
        (removeAvatar ? null : (avatarUrl ?? personRecord.avatar_url)),
      avatar_thumbnail_url:
        avatarPreview ??
        (removeAvatar
          ? null
          : (personRecord.avatar_thumbnail_url ?? avatarUrl ?? personRecord.avatar_url)),
    };
  }, [personRecord, firstName, lastName, avatarPreview, avatarUrl, removeAvatar]);

  function onAvatarPicked(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) {
      return;
    }
    if (!f.type.startsWith('image/')) {
      setSaveError('Нужен файл в формате изображения');
      return;
    }
    setSaveError(null);
    setRemoveAvatar(false);
    setAvatarPreview((prev) => {
      if (prev) {
        URL.revokeObjectURL(prev);
      }
      return URL.createObjectURL(f);
    });
    setAvatarFile(f);
  }

  function clearPickedAvatar() {
    setAvatarFile(null);
    setAvatarPreview((prev) => {
      if (prev) {
        URL.revokeObjectURL(prev);
      }
      return null;
    });
  }

  function removeExistingAvatar() {
    clearPickedAvatar();
    setRemoveAvatar(true);
    setAvatarUrl(null);
  }

  const displayedAvatarSrc =
    avatarPreview ??
    (removeAvatar
      ? null
      : resolveRailsBlobUrl(
          personRecord?.avatar_thumbnail_url ?? avatarUrl,
        ));
  const hasSavedAvatar = Boolean(avatarUrl) && !removeAvatar;
  const hasVisibleAvatar = Boolean(displayedAvatarSrc);
  const hasPartners = (personRecord?.partners.length ?? 0) > 0;
  const visibleTabs = EDIT_PERSON_TABS.filter(
    (tab) => tab.value !== 'marriage' || hasPartners,
  );
  const todayIso = todayIsoDate();

  function showValidationError(message: string, tab: EditPersonTab) {
    setActiveTab(tab);
    setSaveError(message);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!id) {
      return;
    }
    setSaveError(null);

    const todayIso = todayIsoDate();
    if (isDateAfterToday(dateOfBirth, todayIso)) {
      showValidationError('Дата рождения не может быть позже сегодняшней.', 'birth');
      return;
    }
    if (!deathUnknown && isDateAfterToday(dateOfDeath, todayIso)) {
      showValidationError('Дата смерти не может быть позже сегодняшней.', 'death');
      return;
    }
    if (
      !deathUnknown &&
      isDeathDateBeforeBirth(dateOfBirth, dateOfDeath, birthYearOnly, deathYearOnly)
    ) {
      showValidationError('Дата смерти не может быть раньше даты рождения.', 'death');
      return;
    }

    if (birthYearOnly) {
      if (!dateOfBirth || !/^\d{4}-01-01$/.test(dateOfBirth)) {
        showValidationError(
          'Укажите четырёхзначный год рождения (режим «известен только год»).',
          'birth',
        );
        return;
      }
    }
    if (!deathUnknown && deathYearOnly) {
      if (!dateOfDeath || !/^\d{4}-01-01$/.test(dateOfDeath)) {
        showValidationError(
          'Укажите четырёхзначный год смерти (режим «известен только год»).',
          'death',
        );
        return;
      }
    }

    const parentBornAfterChild = findParentBornAfterChild(
      dateOfBirth,
      birthYearOnly,
      personRecord?.parents ?? [],
    );
    if (parentBornAfterChild) {
      showValidationError(
        `Дата рождения не может быть раньше даты рождения родителя ${personDisplayName({
          first_name: parentBornAfterChild.first_name,
          last_name: parentBornAfterChild.last_name ?? null,
        })}.`,
        'birth',
      );
      return;
    }

    const childBornBeforeParent = findChildBornBeforeParent(
      dateOfBirth,
      birthYearOnly,
      personRecord?.children ?? [],
    );
    if (childBornBeforeParent) {
      showValidationError(
        `Дата рождения не может быть позже даты рождения ребёнка ${personDisplayName({
          first_name: childBornBeforeParent.first_name,
          last_name: childBornBeforeParent.last_name ?? null,
        })}.`,
        'birth',
      );
      return;
    }

    for (const partner of personRecord?.partners ?? []) {
      const marriageDate = marriageDates[partner.partnership_id] ?? '';
      if (!marriageDate) {
        continue;
      }
      if (isDateAfterToday(marriageDate, todayIso)) {
        showValidationError(
          'Дата бракосочетания не может быть позже текущей даты.',
          'marriage',
        );
        return;
      }
      if (dateOfBirth && isDateBefore(marriageDate, dateOfBirth)) {
        showValidationError(
          'Дата бракосочетания не может быть раньше даты рождения персоны.',
          'marriage',
        );
        return;
      }
      if (partner.date_of_birth && isDateBefore(marriageDate, partner.date_of_birth)) {
        showValidationError(
          `Дата бракосочетания не может быть раньше даты рождения партнёра ${personDisplayName(partner)}.`,
          'marriage',
        );
        return;
      }
    }

    setSaving(true);

    const birthText = birthInput.trim();
    const deathText = deathInput.trim();

    let birth_latitude: number | null = null;
    let birth_longitude: number | null = null;
    let death_latitude: number | null = null;
    let death_longitude: number | null = null;

    if (birthText) {
      const c = await resolvePlaceCoordinates(birthInput, birthPlace);
      if (!c) {
        showValidationError(
          'Не удалось получить координаты для места рождения. Выберите населённый пункт из выпадающего списка или уточните название.',
          'birth',
        );
        setSaving(false);
        return;
      }
      birth_latitude = c.lat;
      birth_longitude = c.lng;
    }

    if (deathText) {
      const c = await resolvePlaceCoordinates(deathInput, deathPlace);
      if (!c) {
        showValidationError(
          'Не удалось получить координаты для места смерти. Выберите населённый пункт из выпадающего списка или уточните название.',
          'death',
        );
        setSaving(false);
        return;
      }
      death_latitude = c.lat;
      death_longitude = c.lng;
    }

    const input: PersonUpdateInput = {
      first_name: firstName,
      last_name: lastName.trim() ? lastName : null,
      gender,
      bio: bio || null,
      date_of_birth: dateOfBirth || null,
      date_of_death: deathUnknown ? null : dateOfDeath || null,
      birth_date_year_only: birthYearOnly,
      death_date_year_only: deathUnknown ? false : deathYearOnly,
      death_date_unknown: deathUnknown,
      location_of_birth: birthText || null,
      location_of_death: deathText || null,
      birth_latitude,
      birth_longitude,
      death_latitude,
      death_longitude,
      partnerships: (personRecord?.partners ?? []).map((partner) => ({
        id: partner.partnership_id,
        date_started: marriageDates[partner.partnership_id] || null,
      })),
    };
    if (avatarFile) {
      input.avatar = avatarFile;
    } else if (removeAvatar) {
      input.remove_avatar = true;
    }

    try {
      const updated = await updatePerson(id, input);
      navigate(`/person/${encodeURIComponent(String(updated.id))}`, { replace: true });
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : 'Не удалось сохранить');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <SessionLoading message="Загружаем персону…" />;
  }

  if (loadError || !id) {
    return (
      <Container maxWidth="sm" sx={{ py: 4 }}>
        <Alert severity="error" role="alert" sx={{ mb: 2 }}>
          {loadError ?? 'Неверный адрес'}
        </Alert>
        <Button component={RouterLink} to="/" variant="contained">
          Назад к древу
        </Button>
      </Container>
    );
  }

  if (!personRecord || !profileForShell) {
    return (
      <Container maxWidth="sm" sx={{ py: 4 }}>
        <Alert severity="error" role="alert" sx={{ mb: 2 }}>
          Не удалось загрузить данные профиля
        </Alert>
        <Button component={RouterLink} to="/" variant="contained">
          Назад к древу
        </Button>
      </Container>
    );
  }

  if (user?.role === 'user') {
    return <Navigate to={`/person/${encodeURIComponent(id)}`} replace />;
  }

  const breadcrumbs = (
    <Breadcrumbs sx={{ '& li': { typography: 'body2' } }}>
      <Link component={RouterLink} to="/" underline="hover" color="inherit">
        Семейное древо
      </Link>
      <Link
        component={RouterLink}
        to={`/person/${encodeURIComponent(id)}`}
        underline="hover"
        color="inherit"
      >
        {displayName || personDisplayName(personRecord)}
      </Link>
      <Typography color="text.primary">Редактирование</Typography>
    </Breadcrumbs>
  );

  return (
    <PersonProfileShell
      person={profileForShell}
      personId={id}
      activeTab="edit"
      breadcrumbs={breadcrumbs}
      familyTreeTo={buildFamilyTreeHref(profileForShell)}
      showEditProfileButton={false}
    >
      <ValidationSnackbar message={saveError} onClose={() => setSaveError(null)} />
      <Paper
        elevation={0}
        sx={{
          borderRadius: 2,
          border: 1,
          borderColor: 'divider',
          p: { xs: 2, sm: 3 },
        }}
      >
        <Typography variant="h6" component="h2" gutterBottom sx={{ fontWeight: 700 }}>
          Данные персоны
        </Typography>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <Tabs
            value={activeTab}
            onChange={(_event, value: EditPersonTab) => setActiveTab(value)}
            variant="fullWidth"
            aria-label="Разделы формы"
            sx={{
              minHeight: 48,
              border: 1,
              borderColor: 'divider',
              borderRadius: 2,
              bgcolor: 'background.paper',
              overflow: 'hidden',
              '& .MuiTab-root': {
                minHeight: 48,
                px: { xs: 0.5, sm: 1 },
                fontSize: { xs: '0.8125rem', sm: '0.875rem' },
                lineHeight: 1.25,
                whiteSpace: 'normal',
                textTransform: 'none',
                fontWeight: 600,
              },
            }}
          >
            {visibleTabs.map((tab) => (
              <Tab
                key={tab.value}
                value={tab.value}
                label={tab.label}
                id={`edit-person-tab-${tab.value}`}
                aria-controls={`edit-person-tabpanel-${tab.value}`}
              />
            ))}
          </Tabs>

          <Box component="form" onSubmit={onSubmit} noValidate>
            <Box
              role="tabpanel"
              id={`edit-person-tabpanel-${activeTab}`}
              aria-labelledby={`edit-person-tab-${activeTab}`}
            >
              {activeTab === 'general' && (
                <Stack spacing={2.5}>
                  <Box>
                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                      Аватар
                    </Typography>
                    <Stack
                      direction="row"
                      spacing={2}
                      sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}
                    >
                      <MuiAvatar
                        src={displayedAvatarSrc ?? undefined}
                        alt={personDisplayName({
                          first_name: firstName,
                          last_name: lastName || null,
                        })}
                        sx={{ width: 96, height: 96 }}
                      />
                      <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
                        <Button component="label" variant="outlined" disabled={saving}>
                          {hasVisibleAvatar || avatarFile
                            ? 'Выбрать другое фото'
                            : 'Загрузить фото'}
                          <input type="file" accept="image/*" hidden onChange={onAvatarPicked} />
                        </Button>
                        {avatarFile && (
                          <Button
                            type="button"
                            size="small"
                            onClick={clearPickedAvatar}
                            disabled={saving}
                          >
                            Сбросить выбор
                          </Button>
                        )}
                        {hasSavedAvatar && !avatarFile && (
                          <Button
                            type="button"
                            size="small"
                            color="error"
                            onClick={removeExistingAvatar}
                            disabled={saving}
                          >
                            Удалить аватар
                          </Button>
                        )}
                      </Stack>
                    </Stack>
                  </Box>

                  <TextField
                    required
                    label="Имя"
                    name="first_name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    fullWidth
                    autoComplete="given-name"
                  />

                  <TextField
                    label="Фамилия"
                    name="last_name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    fullWidth
                    autoComplete="family-name"
                  />

                  <FormControl fullWidth>
                    <InputLabel id="edit-person-gender-label">Пол</InputLabel>
                    <Select
                      labelId="edit-person-gender-label"
                      id="edit-person-gender"
                      name="gender"
                      value={gender}
                      label="Пол"
                      onChange={(e: SelectChangeEvent) => setGender(e.target.value)}
                    >
                      {GENDERS.map((g) => (
                        <MenuItem key={g.value} value={g.value}>
                          {g.label}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  <TextField
                    label="Биография"
                    name="bio"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    fullWidth
                    multiline
                    minRows={3}
                  />
                </Stack>
              )}

              {activeTab === 'birth' && (
                <Stack spacing={2.5}>
                  <Box>
                    {birthYearOnly ? (
                      <TextField
                        label="Год рождения"
                        name="birth_year"
                        value={birthYearInput}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                          setBirthYearInput(digits);
                          if (digits.length === 4) {
                            const y = Number(digits);
                            if (y >= 1 && y <= 9999) {
                              setDateOfBirth(`${digits}-01-01`);
                            }
                          } else {
                            setDateOfBirth('');
                          }
                        }}
                        fullWidth
                        placeholder="Например, 1920"
                        slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 4 } }}
                      />
                    ) : (
                      <TextField
                        label="Дата рождения"
                        name="date_of_birth"
                        type="date"
                        value={dateOfBirth}
                        onChange={(e) => setDateOfBirth(e.target.value)}
                        fullWidth
                        slotProps={{
                          inputLabel: { shrink: true },
                          htmlInput: { max: todayIso },
                        }}
                      />
                    )}
                    <FormControlLabel
                      sx={{ mt: 0.5, alignItems: 'flex-start', ml: 0 }}
                      control={
                        <Checkbox
                          checked={birthYearOnly}
                          onChange={(_, checked) => {
                            setBirthYearOnly(checked);
                            if (checked) {
                              const y = extractGenealogyYear(dateOfBirth);
                              if (y) {
                                setDateOfBirth(`${y}-01-01`);
                                setBirthYearInput(y);
                              } else {
                                setDateOfBirth('');
                                setBirthYearInput('');
                              }
                            }
                          }}
                        />
                      }
                      label="Известен только год рождения (день и месяц неизвестны)"
                    />
                  </Box>

                  <PlaceAutocomplete
                    fieldLabel="Место рождения"
                    helperText={LOCATION_HELPER}
                    place={birthPlace}
                    inputValue={birthInput}
                    onPlaceChange={(place, input) => {
                      setBirthPlace(place);
                      setBirthInput(input);
                    }}
                    disabled={saving}
                  />

                  <SettlementMapPicker
                    title="Карта — место рождения"
                    variant="birth"
                    marker={birthPlace ? { lat: birthPlace.lat, lng: birthPlace.lng } : null}
                    onPick={(s) => {
                      setBirthPlace(s);
                      setBirthInput(s.label);
                    }}
                    disabled={saving}
                  />
                </Stack>
              )}

              {activeTab === 'death' && (
                <Stack spacing={2.5}>
                  <Box>
                    {deathYearOnly ? (
                      <TextField
                        label="Год смерти"
                        name="death_year"
                        value={deathYearInput}
                        disabled={deathUnknown}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                          setDeathYearInput(digits);
                          if (digits.length === 4) {
                            const y = Number(digits);
                            if (y >= 1 && y <= 9999) {
                              setDateOfDeath(`${digits}-01-01`);
                            }
                          } else {
                            setDateOfDeath('');
                          }
                        }}
                        fullWidth
                        placeholder="Например, 1995"
                        slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 4 } }}
                      />
                    ) : (
                      <TextField
                        label="Дата смерти"
                        name="date_of_death"
                        type="date"
                        value={dateOfDeath}
                        disabled={deathUnknown}
                        onChange={(e) => setDateOfDeath(e.target.value)}
                        fullWidth
                        slotProps={{
                          inputLabel: { shrink: true },
                          htmlInput: { max: todayIso },
                        }}
                      />
                    )}
                    <FormControlLabel
                      sx={{ mt: 0.5, alignItems: 'flex-start', ml: 0 }}
                      control={
                        <Checkbox
                          checked={deathYearOnly}
                          disabled={deathUnknown}
                          onChange={(_, checked) => {
                            setDeathYearOnly(checked);
                            if (checked) {
                              const y = extractGenealogyYear(dateOfDeath);
                              if (y) {
                                setDateOfDeath(`${y}-01-01`);
                                setDeathYearInput(y);
                              } else {
                                setDateOfDeath('');
                                setDeathYearInput('');
                              }
                            }
                          }}
                        />
                      }
                      label="Известен только год смерти (день и месяц неизвестны)"
                    />
                    <FormControlLabel
                      sx={{ mt: 0.5, alignItems: 'flex-start', ml: 0 }}
                      control={
                        <Checkbox
                          checked={deathUnknown}
                          onChange={(_, checked) => {
                            setDeathUnknown(checked);
                            if (checked) {
                              setDeathYearOnly(false);
                              setDateOfDeath('');
                              setDeathYearInput('');
                            }
                          }}
                        />
                      }
                      label="Дата смерти неизвестно"
                    />
                  </Box>

                  <PlaceAutocomplete
                    fieldLabel="Место смерти"
                    helperText={LOCATION_HELPER}
                    place={deathPlace}
                    inputValue={deathInput}
                    onPlaceChange={(place, input) => {
                      setDeathPlace(place);
                      setDeathInput(input);
                    }}
                    disabled={saving}
                  />

                  <SettlementMapPicker
                    title="Карта — место смерти"
                    variant="death"
                    marker={deathPlace ? { lat: deathPlace.lat, lng: deathPlace.lng } : null}
                    onPick={(s) => {
                      setDeathPlace(s);
                      setDeathInput(s.label);
                    }}
                    disabled={saving}
                  />
                </Stack>
              )}

              {activeTab === 'marriage' && hasPartners && (
                <Stack spacing={2.5}>
                  <Typography variant="body2" color="text.secondary">
                    Укажите дату бракосочетания для каждого партнёра.
                  </Typography>
                  <Stack spacing={2}>
                    {personRecord.partners.map((partner) => (
                      <Box
                        key={partner.partnership_id}
                        sx={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: { xs: 'stretch', sm: 'center' },
                          gap: 2,
                          p: 2,
                          border: 1,
                          borderColor: 'divider',
                          borderRadius: 2,
                        }}
                      >
                        <Stack
                          direction="row"
                          spacing={1.5}
                          sx={{ flex: '1 1 220px', minWidth: 0, alignItems: 'center' }}
                        >
                          <MuiAvatar
                            src={resolveRailsBlobUrl(
                              partner.avatar_thumbnail_url ?? partner.avatar_url,
                            )}
                            alt={personDisplayName(partner)}
                            sx={{ width: 40, height: 40, flexShrink: 0 }}
                          >
                            {personInitials(partner)}
                          </MuiAvatar>
                          <Box sx={{ minWidth: 0 }}>
                            <Link
                              component={RouterLink}
                              to={`/person/${encodeURIComponent(String(partner.id))}`}
                              underline="hover"
                              color="primary"
                              sx={{ fontWeight: 600, wordBreak: 'break-word' }}
                            >
                              {personDisplayName(partner)}
                            </Link>
                          </Box>
                        </Stack>
                        <TextField
                          label="Дата бракосочетания"
                          type="date"
                          value={marriageDates[partner.partnership_id] ?? ''}
                          onChange={(e) =>
                            setMarriageDates((prev) => ({
                              ...prev,
                              [partner.partnership_id]: e.target.value,
                            }))
                          }
                          disabled={saving}
                          slotProps={{
                            inputLabel: { shrink: true },
                            htmlInput: { max: todayIso },
                          }}
                          sx={{ flex: '0 1 240px', minWidth: { xs: '100%', sm: 220 } }}
                        />
                      </Box>
                    ))}
                  </Stack>
                </Stack>
              )}
            </Box>

            <Stack
              direction="row"
              spacing={2}
              sx={{
                pt: 2.5,
                mt: 2.5,
                borderTop: 1,
                borderColor: 'divider',
                justifyContent: 'flex-end',
                flexWrap: 'wrap',
              }}
            >
              <Button
                component={RouterLink}
                to={`/person/${encodeURIComponent(id)}`}
                disabled={saving}
              >
                Отмена
              </Button>
              <Button type="submit" variant="contained" disabled={saving || !firstName.trim()}>
                {saving ? 'Сохраняем…' : 'Сохранить'}
              </Button>
            </Stack>
          </Box>
        </Box>
      </Paper>
    </PersonProfileShell>
  );
}
