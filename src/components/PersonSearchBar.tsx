import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import SearchIcon from '@mui/icons-material/Search';
import Box from '@mui/material/Box';
import Collapse from '@mui/material/Collapse';
import IconButton from '@mui/material/IconButton';

import {
  chartPersonLinkSelectOptions,
  fetchFamilyChart,
  type ChartPersonOption,
} from '../familyChartApi';
import { buildFamilyTreeMainHref } from '../lib/familyChartNavigation';
import { ChartPersonAutocomplete } from './ChartPersonAutocomplete';

/**
 * Поиск по персонам в шапке: иконка лупы раскрывает autocomplete справа от неё.
 * Выбор персоны открывает древо с этой персоной в качестве корня.
 */
export function PersonSearchBar() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<ChartPersonOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    fetchFamilyChart()
      .then((chart) => {
        if (!cancelled) {
          setOptions(chartPersonLinkSelectOptions(chart));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setOptions([]);
          setLoadError(true);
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
  }, [open]);

  function handleSelect(person: ChartPersonOption | null) {
    if (!person) {
      return;
    }
    setOpen(false);
    navigate(buildFamilyTreeMainHref(person.chartNodeId), {
      replace: pathname === '/tree',
    });
  }

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
      <IconButton
        color="inherit"
        size="small"
        aria-label={open ? 'Скрыть поиск по персонам' : 'Поиск по персонам'}
        aria-expanded={open}
        aria-controls={open ? 'main-person-search' : undefined}
        onClick={() => setOpen((value) => !value)}
        sx={{ flexShrink: 0 }}
      >
        <SearchIcon fontSize="small" />
      </IconButton>
      <Collapse in={open} orientation="horizontal" unmountOnExit timeout={180}>
        <Box sx={{ width: { xs: 140, sm: 220, md: 250, lg: 290 }, pl: 0.5 }}>
          <ChartPersonAutocomplete
            instanceKey="main-search"
            options={options}
            value={null}
            onChange={handleSelect}
            label="Поиск по персонам"
            autoFocus
            loading={loading}
            size="small"
            noOptionsText={loadError ? 'Не удалось загрузить список персон' : undefined}
          />
        </Box>
      </Collapse>
    </Box>
  );
}
