import React, { useEffect, useId, useRef, useState } from 'react';
import CircularProgress from '@mui/material/CircularProgress';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import SvgIcon, { type SvgIconProps } from '@mui/material/SvgIcon';
import Typography from '@mui/material/Typography';
import CommentIcon from '@mui/icons-material/Comment';
import PersonOutlinedIcon from '@mui/icons-material/PersonOutlined';
import type { SxProps, Theme } from '@mui/material/styles';

import type { GalleryMasonryItem } from '../api/galleryPhotoApi';
import { galleryPhotoGridSx } from '../gallery/galleryPhotoGrid';
import { GalleryPhotoPolaroidCard } from './GalleryPhotoPolaroidCard';
import { GalleryPhotoTaggedPeopleLinks } from './GalleryPhotoTaggedPeople';
import { GalleryPhotoViewerModal } from './GalleryPhotoViewerModal';

export type { GalleryMasonryItem } from '../api/galleryPhotoApi';

const cardMetaIconSx = { width: 14, height: 14 };

function GalleryPhotoCardCountsRow({
  taggedCount,
  commentCount,
  showTaggedCount,
}: {
  taggedCount: number;
  commentCount: number;
  showTaggedCount: boolean;
}) {
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 1.25,
      }}
    >
      {showTaggedCount ? (
        <Box
          component="span"
          sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
          aria-label={`Отмечено персон: ${taggedCount}`}
        >
          <PersonOutlinedIcon sx={cardMetaIconSx} />
          <Typography component="span" variant="caption" sx={{ lineHeight: 1.2 }}>
            {taggedCount}
          </Typography>
        </Box>
      ) : null}
      <Box
        component="span"
        sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
        aria-label={`Комментариев: ${commentCount}`}
      >
        <CommentIcon sx={cardMetaIconSx} />
        <Typography component="span" variant="caption" sx={{ lineHeight: 1.2 }}>
          {commentCount}
        </Typography>
      </Box>
    </Box>
  );
}

function GearIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24" fontSize="inherit">
      <path d="M19.14 12.94c.04-.31.06-.63.06-.94 0-.31-.02-.63-.06-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.499.499 0 0 0-.59.22l-1.92 3.32c-.12.22-.07.47.12.61l2.03 1.58c-.05.31-.08.63-.08.94s.03.63.06.94l-2.03 1.58a.499.499 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z" />
    </SvgIcon>
  );
}

function OwnerPhotoMenu({
  menuInstanceId,
  onEdit,
  onTagPeople,
  onDelete,
}: {
  menuInstanceId: string;
  onEdit?: () => void;
  onTagPeople?: () => void;
  onDelete?: () => void;
}) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  return (
    <>
      <IconButton
        aria-label="Действия с фото"
        aria-controls={open ? menuInstanceId : undefined}
        aria-haspopup="true"
        aria-expanded={open ? 'true' : undefined}
        onClick={(e) => {
          e.stopPropagation();
          setAnchorEl(e.currentTarget);
        }}
        size="small"
        sx={{ color: 'common.white' }}
      >
        <GearIcon fontSize="small" />
      </IconButton>
      <Menu
        id={menuInstanceId}
        anchorEl={anchorEl}
        open={open}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        {onEdit ? (
          <MenuItem
            onClick={() => {
              setAnchorEl(null);
              onEdit();
            }}
          >
            Редактировать
          </MenuItem>
        ) : null}
        {onTagPeople ? (
          <MenuItem
            onClick={() => {
              setAnchorEl(null);
              onTagPeople();
            }}
          >
            Отметить персону
          </MenuItem>
        ) : null}
        {onDelete ? (
          <MenuItem
            onClick={() => {
              setAnchorEl(null);
              onDelete();
            }}
          >
            Удалить
          </MenuItem>
        ) : null}
      </Menu>
    </>
  );
}

export interface GalleryPhotoMasonryProps {
  photos: GalleryMasonryItem[];
  cols: number;
  gap?: number;
  /** Заголовок над сеткой (например, на странице персоны) */
  title?: React.ReactNode;
  currentUserId?: number | null;
  onEdit?: (item: GalleryMasonryItem) => void;
  /** Разметка персон на фото (отдельно от редактирования метаданных). */
  onTagPeople?: (item: GalleryMasonryItem) => void;
  onDelete?: (id: number) => void;
  /** Префикс для id меню (уникальность при нескольких галереях на странице) */
  menuIdPrefix?: string;
  /** После добавления комментария в просмотре — обновить счётчик в родительском состоянии */
  onGalleryPhotoCommentsCountChange?: (photoId: number, commentsCount: number) => void;
  /** Подгрузка следующей страницы при прокрутке к низу сетки */
  onLoadMore?: () => void;
  hasMore?: boolean;
  loadingMore?: boolean;
  /** Фото для полноэкранного просмотра; по умолчанию те же, что в сетке */
  viewerPhotos?: GalleryMasonryItem[];
  /** Контролируемое открытие снимка (например /media/:id) */
  openPhotoId?: number | null;
  onOpenPhotoIdChange?: (photoId: number | null) => void;
  /** На карточке: список имён или только счётчик отметок рядом с комментариями */
  cardTaggedPeopleDisplay?: 'links' | 'count';
  sx?: SxProps<Theme>;
}

export function GalleryPhotoMasonry({
  photos,
  cols,
  gap = 12,
  title,
  currentUserId,
  onEdit,
  onTagPeople,
  onDelete,
  menuIdPrefix = 'gallery-photo',
  onGalleryPhotoCommentsCountChange,
  onLoadMore,
  hasMore = false,
  loadingMore = false,
  viewerPhotos,
  openPhotoId = null,
  onOpenPhotoIdChange,
  cardTaggedPeopleDisplay = 'links',
  sx,
}: GalleryPhotoMasonryProps) {
  const reactId = useId();
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const modalPhotos = viewerPhotos ?? photos;
  const isControlled = typeof onOpenPhotoIdChange === 'function';
  const derivedIndex =
    isControlled && openPhotoId != null ? modalPhotos.findIndex((p) => p.id === openPhotoId) : -1;
  const modalOpen = isControlled ? derivedIndex >= 0 : viewerOpen;
  const modalIndex = isControlled && derivedIndex >= 0 ? derivedIndex : viewerIndex;

  useEffect(() => {
    if (!onLoadMore || !hasMore || loadingMore) {
      return;
    }
    const node = loadMoreSentinelRef.current;
    if (!node) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          onLoadMore();
        }
      },
      { root: null, rootMargin: '240px 0px', threshold: 0 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [onLoadMore, hasMore, loadingMore]);

  if (photos.length === 0 && !modalOpen) {
    return null;
  }

  const canManage = Boolean(currentUserId != null && (onEdit || onTagPeople || onDelete));

  return (
    <Box sx={sx}>
      <GalleryPhotoViewerModal
        open={modalOpen}
        onClose={() => {
          if (onOpenPhotoIdChange) {
            onOpenPhotoIdChange(null);
          } else {
            setViewerOpen(false);
          }
        }}
        photos={modalPhotos}
        index={modalIndex}
        onIndexChange={(nextIndex) => {
          if (onOpenPhotoIdChange) {
            const next = modalPhotos[nextIndex];
            if (next) {
              onOpenPhotoIdChange(next.id);
            }
          } else {
            setViewerIndex(nextIndex);
          }
        }}
        currentUserId={currentUserId}
        onCommentsCountChange={onGalleryPhotoCommentsCountChange}
      />
      {title}
      {photos.length > 0 ? (
        <Box sx={galleryPhotoGridSx(cols, gap)}>
          {photos.map((item, photoIndex) => {
            const tagged = item.tagged_people ?? [];
            const commentCount = item.comments_count ?? 0;
            const footerNode =
              cardTaggedPeopleDisplay === 'count' ? (
                <GalleryPhotoCardCountsRow
                  taggedCount={tagged.length}
                  commentCount={commentCount}
                  showTaggedCount
                />
              ) : (
                <>
                  {tagged.length > 0 ? <GalleryPhotoTaggedPeopleLinks tagged={tagged} /> : null}
                  <Box sx={{ mt: tagged.length > 0 ? 0.5 : 0 }}>
                    <GalleryPhotoCardCountsRow
                      taggedCount={tagged.length}
                      commentCount={commentCount}
                      showTaggedCount={false}
                    />
                  </Box>
                </>
              );
            const isOwner = canManage && item.user_id === currentUserId;
            const year = item.taken_year != null && !Number.isNaN(item.taken_year) ? item.taken_year : null;
            const caption = year != null ? String(year) : undefined;

            return (
              <GalleryPhotoPolaroidCard
                key={item.id}
                imageUrl={item.thumbnail_url ?? item.preview_url ?? item.image_url}
                fallbackImageUrl={item.preview_url ?? item.image_url}
                alt={year != null ? `Фото, ${year}` : 'Фото'}
                caption={caption}
                footer={footerNode}
                onClick={() => {
                  if (onOpenPhotoIdChange) {
                    onOpenPhotoIdChange(item.id);
                  } else {
                    setViewerIndex(photoIndex);
                    setViewerOpen(true);
                  }
                }}
                action={
                  isOwner ? (
                    <OwnerPhotoMenu
                      menuInstanceId={`${menuIdPrefix}-menu-${reactId}-${item.id}`}
                      onEdit={onEdit ? () => onEdit(item) : undefined}
                      onTagPeople={onTagPeople ? () => onTagPeople(item) : undefined}
                      onDelete={onDelete ? () => onDelete(item.id) : undefined}
                    />
                  ) : undefined
                }
              />
            );
          })}
        </Box>
      ) : null}
      {onLoadMore && hasMore ? (
        <Box
          ref={loadMoreSentinelRef}
          sx={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            minHeight: 48,
            py: 2,
          }}
          aria-hidden={!loadingMore}
        >
          {loadingMore ? <CircularProgress size={28} aria-label="Загрузка фотографий" /> : null}
        </Box>
      ) : null}
    </Box>
  );
}
