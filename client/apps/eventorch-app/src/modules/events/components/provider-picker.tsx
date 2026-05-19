'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm } from 'react-hook-form';
import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@eventorch/ui/components/command';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@eventorch/ui/components/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@eventorch/ui/components/popover';
import { FormField } from '@eventorch/ui/lib/inputs';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import type { AnyIconName } from '@eventorch/ui/lib/icons/types';
import { cn } from '@eventorch/ui/lib/utils';
import { useEffect, useMemo, useRef, useState } from 'react';
import { HttpAdapter } from '@/lib/http/http-adapter';
import { container, dependencies } from '@/lib/tools/dependencies';
import type {
  CreateProviderPayload,
  EventType,
  ProviderApiItem,
  ProviderCategory,
} from '../types/orchestration';
import { eventTypeOptions, providerCategoryLabels, providerCategoryOptions } from '../types/orchestration';
import { ProvidersService } from '@/modules/events';
import { getMockProviders, isMockProvider } from '../lib/mock-providers';
import {
  quickAddProviderSchema,
  type QuickAddProviderFormData,
} from '../schemas';
import {
  QuickAddProviderFormSchema,
  getSortedFields,
  resolveFieldType,
  resolveFieldOptions,
  isRequired,
} from '../form-schemas';

interface ProviderPickerProperties {
  readonly eventType: EventType;
  readonly selectedProviderId: string | null;
  readonly onSelect: (
    providerId: string,
    providerName: string,
    metadata?: { readonly isMock: boolean },
  ) => void;
  readonly disabled?: boolean;
}

const CHEVRON_DOWN: AnyIconName = 'ChevronsUpDown';
const PEOPLE: AnyIconName = 'People';
const PLUS: AnyIconName = 'Plus';
const BUILDING: AnyIconName = 'Building2';
const LOADER: AnyIconName = 'Loader';

function getProvidersService(): ProvidersService {
  const http = container.get<HttpAdapter>(dependencies.HTTP_ADAPTER);
  return new ProvidersService(http);
}

interface QuickAddProviderFormProperties {
  readonly eventType: EventType;
  readonly onCreated: (provider: ProviderApiItem) => void;
  readonly onCancel: () => void;
}

function QuickAddProviderForm({ eventType, onCreated, onCancel }: QuickAddProviderFormProperties) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const providersService = useMemo(() => getProvidersService(), []);

  const form = useForm<QuickAddProviderFormData>({
    resolver: zodResolver(quickAddProviderSchema),
    defaultValues: {
      name: '',
      location: '',
      eventTypes: [eventType],
      contactEmail: '',
      contactPhone: '',
      description: '',
      website: '',
      rating: undefined,
    },
  });

  const handleSubmit = form.handleSubmit(async (payload) => {
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const createPayload: CreateProviderPayload = {
        name: payload.name.trim(),
        category: payload.category,
        location: payload.location.trim(),
        eventTypes: payload.eventTypes.join(','),
        contactEmail: payload.contactEmail?.trim() || undefined,
        contactPhone: payload.contactPhone?.trim() || undefined,
        description: payload.description?.trim() || undefined,
        website: payload.website?.trim() || undefined,
        rating: payload.rating,
      };
      const created = await providersService.create(createPayload);
      onCreated(created);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Failed to create provider.');
    } finally {
      setIsSubmitting(false);
    }
  });

  const sortedFields = getSortedFields(QuickAddProviderFormSchema);
  const selectedEventTypes = form.watch('eventTypes') ?? [];
  const eventTypesError = form.formState.errors.eventTypes?.message;

  const toggleEventType = (value: EventType) => {
    const current = form.getValues('eventTypes') ?? [];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    form.setValue('eventTypes', next, { shouldValidate: true });
  };

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit}>
        <div className="max-h-[60vh] space-y-4 overflow-y-auto py-2 pr-1">
          {sortedFields.map(([name, fieldSchema]) => (
            <FormField
              key={name}
              name={name}
              label={fieldSchema['x-label']}
              type={resolveFieldType(fieldSchema['x-source'], name)}
              placeholder={fieldSchema['x-description']}
              required={isRequired(QuickAddProviderFormSchema, name)}
              options={resolveFieldOptions(fieldSchema['x-source'])}
            />
          ))}

          <div className="space-y-2">
            <div className="text-sm font-medium">
              Event types <span className="ml-0.5 text-destructive">*</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {eventTypeOptions.map((opt) => {
                const isActive = selectedEventTypes.includes(opt.value);
                return (
                  <button
                    className={cn(
                      'inline-flex items-center rounded-full border px-2.5 py-1 text-xs transition-colors',
                      isActive
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border text-muted-foreground hover:border-primary/50 hover:text-foreground',
                    )}
                    key={opt.value}
                    onClick={() => toggleEventType(opt.value)}
                    type="button"
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {eventTypesError ? (
              <p className="text-sm text-destructive">{eventTypesError}</p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Which event types does this provider serve?
              </p>
            )}
          </div>

          {submitError && (
            <p className="text-sm text-destructive">{submitError}</p>
          )}
        </div>

        <DialogFooter>
          <Button onClick={onCancel} type="button" variant="outline">
            Cancel
          </Button>
          <Button disabled={isSubmitting} type="submit" variant="primary">
            <Icon name={PLUS} size={14} />
            {isSubmitting ? 'Adding…' : 'Add provider'}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}

export function ProviderPicker({
  eventType,
  selectedProviderId,
  onSelect,
  disabled = false,
}: ProviderPickerProperties) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<ProviderCategory | null>(null);
  const [results, setResults] = useState<readonly ProviderApiItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<ProviderApiItem | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const providersService = useMemo(() => getProvidersService(), []);

  useEffect(() => {
    if (!open) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(async () => {
      setIsLoading(true);
      try {
        const response = await providersService.search({
          search: search || undefined,
          category: activeCategory ?? undefined,
          eventType,
          size: 20,
        });
        const fallbackProviders = getMockProviders({
          activeCategory,
          eventType,
          search,
        });
        setResults(response.content.length > 0 ? response.content : fallbackProviders);
      } catch {
        setResults(getMockProviders({ activeCategory, eventType, search }));
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [search, activeCategory, open, eventType, providersService]);

  useEffect(() => {
    if (open && selectedProviderId) {
      providersService.getById(selectedProviderId).then(setSelectedProvider).catch(() => setSelectedProvider(null));
    }
  }, [open, selectedProviderId, providersService]);

  const handleSelect = (provider: ProviderApiItem) => {
    onSelect(provider.id, provider.name, { isMock: isMockProvider(provider.id) });
    setSelectedProvider(provider);
    setOpen(false);
  };

  const handleQuickAddCreated = (provider: ProviderApiItem) => {
    handleSelect(provider);
    setQuickAddOpen(false);
  };

  const toggleCategory = (category: ProviderCategory) => {
    setActiveCategory((prev) => (prev === category ? null : category));
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            className={cn(
              'flex w-full items-center gap-2 rounded-md border border-input bg-background',
              'px-3 py-2 text-sm transition-colors hover:bg-accent/50',
              'disabled:cursor-not-allowed disabled:opacity-50',
              'min-h-12',
            )}
            disabled={disabled}
            type="button"
          >
            <Icon name={PEOPLE} size={16} className="shrink-0 text-muted-foreground" />
            <span className={cn(!selectedProvider && !selectedProviderId && 'text-muted-foreground')}>
              {selectedProvider?.name ?? (selectedProviderId ? 'Loading…' : 'Search providers…')}
            </span>
            <Icon name={CHEVRON_DOWN} size={14} className="ml-auto shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-(--radix-popover-trigger-width) p-0"
          sideOffset={4}
        >
          <Command shouldFilter={false}>
            <CommandInput
              onValueChange={setSearch}
              placeholder="Type to search providers…"
              value={search}
            />

            <div className="flex flex-wrap gap-1 border-b px-3 py-2">
              <button
                className={cn(
                  'inline-flex items-center rounded-full border px-2 py-0.5 text-xs transition-colors',
                  activeCategory === null
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground hover:border-primary/50 hover:text-foreground',
                )}
                onClick={() => setActiveCategory(null)}
                type="button"
              >
                All
              </button>
              {providerCategoryOptions.slice(0, 6).map((opt) => (
                <button
                  className={cn(
                    'inline-flex items-center rounded-full border px-2 py-0.5 text-xs transition-colors',
                    activeCategory === opt.value
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border text-muted-foreground hover:border-primary/50 hover:text-foreground',
                  )}
                  key={opt.value}
                  onClick={() => toggleCategory(opt.value)}
                  type="button"
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <CommandList>
              {isLoading && (
                <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                  <Icon name={LOADER} size={16} className="animate-spin" />
                  Searching…
                </div>
              )}

              {!isLoading && results.length === 0 && (
                <CommandEmpty>
                  <div className="space-y-3">
                    <p>No providers found.</p>
                    <Button
                      onClick={() => {
                        setOpen(false);
                        setQuickAddOpen(true);
                      }}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      <Icon name={PLUS} size={14} />
                      Quick add provider
                    </Button>
                  </div>
                </CommandEmpty>
              )}

              {!isLoading && results.length > 0 && (
                <CommandGroup heading="Providers">
                  {results.map((provider) => (
                    <CommandItem
                      className="flex cursor-pointer items-center gap-3 py-2"
                      key={provider.id}
                      onSelect={() => handleSelect(provider)}
                      value={provider.id}
                    >
                      <div className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">
                        {provider.name
                          .split(' ')
                          .map((w: string) => w[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{provider.name}</p>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                          <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                            {providerCategoryLabels[provider.category]}
                          </Badge>
                          {provider.location && (
                            <span className="flex items-center gap-0.5">
                              <Icon name={BUILDING} size={10} />
                              {provider.location}
                            </span>
                          )}
                        </div>
                      </div>
                      {provider.rating && (
                        <span className="text-xs font-medium text-amber-500">
                          {provider.rating}/5
                        </span>
                      )}
                    </CommandItem>
                  ))}
                  <CommandItem
                    className="mt-1 cursor-pointer border-t py-2 text-sm text-muted-foreground"
                    onSelect={() => {
                      setOpen(false);
                      setQuickAddOpen(true);
                    }}
                    value="__quick_add__"
                  >
                    <Icon name={PLUS} size={14} />
                    Quick add a new provider
                  </CommandItem>
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      <Dialog open={quickAddOpen} onOpenChange={setQuickAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Quick add provider</DialogTitle>
            <DialogDescription>
              Add a new provider to your directory. You can edit full details later.
            </DialogDescription>
          </DialogHeader>

          <QuickAddProviderForm
            eventType={eventType}
            onCreated={handleQuickAddCreated}
            onCancel={() => setQuickAddOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
