import { useEffect, useRef } from 'react'
import {
  Navigate,
  useLocation,
  useNavigationType,
  useParams,
  useSearchParams,
} from 'react-router'
import { getCategories } from '../api/categories'
import { ApiError } from '../api/client'
import { getProductFilterSummary } from '../api/productFilters'
import {
  getProducts,
  PRODUCT_SORTS,
  type GetProductsParams,
  type ProductSort,
} from '../api/products'
import { ActiveFilters, type ActiveFilter } from '../components/ActiveFilters'
import { Alert } from '../components/Alert'
import { Breadcrumb } from '../components/Breadcrumb'
import { CategoryFilter } from '../components/CategoryFilter'
import { EmptyResults } from '../components/EmptyResults'
import { FiltersPanel } from '../components/FiltersPanel'
import { NotFound } from '../components/NotFound'
import { Pagination } from '../components/Pagination'
import { PriceFilter } from '../components/PriceFilter'
import { ProductCard } from '../components/ProductCard'
import { ProductCardSkeleton } from '../components/ProductCardSkeleton'
import { ShowFilter } from '../components/ShowFilter'
import { SortSelect } from '../components/SortSelect'
import { useLoad } from '../hooks/useLoad'
import { formatPrice, formatPriceRange } from '../utils/formatPrice'
import { formatProductCount } from '../utils/formatProductCount'
import { parsePrice } from '../utils/parsePrice'
import { orderPriceBounds, type PriceBounds } from '../utils/priceBounds'
import { readPage } from '../utils/readPage'

const PAGE_SIZE = 9
const DEFAULT_SORT: ProductSort = 'newest'
const SKELETON_COUNT = 6
const GRID_CLASS =
  'grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4'
const PAGE_CHANGE_STATE = { isPageChange: true }

/** Reads the price filter from the URL. Values that aren't prices are ignored. */
function readPriceBounds(searchParams: URLSearchParams): PriceBounds {
  return orderPriceBounds({
    min: parsePrice(searchParams.get('price_min') ?? '') ?? undefined,
    max: parsePrice(searchParams.get('price_max') ?? '') ?? undefined,
  })
}

function readSort(searchParams: URLSearchParams): ProductSort {
  const value = searchParams.get('sort')
  return PRODUCT_SORTS.find((sort) => sort === value) ?? DEFAULT_SORT
}

/** One entry per filter in the URL. The names are the URL parameters. */
function listActiveFilters(
  price: PriceBounds,
  inStock: boolean,
  isNew: boolean,
): ActiveFilter[] {
  const filters: ActiveFilter[] = []
  if (price.min !== undefined) {
    const label = `From ${formatPrice(Number(price.min))}`
    filters.push({ name: 'price_min', label })
  }
  if (price.max !== undefined) {
    const label = `Up to ${formatPrice(Number(price.max))}`
    filters.push({ name: 'price_max', label })
  }
  if (inStock) {
    filters.push({ name: 'in_stock', label: 'In stock only' })
  }
  if (isNew) {
    filters.push({ name: 'new', label: 'New arrivals only' })
  }
  return filters
}

interface ProductListPageProps {
  /** Shows the products whose name contains this text. */
  searchQuery?: string
}

export function ProductListPage({ searchQuery }: ProductListPageProps) {
  const { slug } = useParams()
  const isCategory = slug !== undefined
  const isSearch = searchQuery !== undefined
  const [searchParams, setSearchParams] = useSearchParams()
  const price = readPriceBounds(searchParams)
  const inStock = searchParams.get('in_stock') === 'true'
  const isNew = searchParams.get('new') === 'true'
  const sort = readSort(searchParams)
  const page = readPage(searchParams)
  const activeFilters = listActiveFilters(price, inStock, isNew)
  const hasFilters = activeFilters.length > 0
  const resultsHeadingRef = useRef<HTMLHeadingElement>(null)

  const productParams: GetProductsParams = {
    q: searchQuery,
    category: slug,
    price_min: price.min === undefined ? undefined : Number(price.min),
    price_max: price.max === undefined ? undefined : Number(price.max),
    in_stock: inStock || undefined,
    new: isNew || undefined,
    sort: sort === DEFAULT_SORT ? undefined : sort,
    page: page === 1 ? undefined : page,
    page_size: PAGE_SIZE,
  }

  const categories = useLoad('categories', getCategories)
  const scope = { q: searchQuery, category: slug }
  const summary = useLoad(JSON.stringify(scope), (signal) =>
    getProductFilterSummary(scope, signal),
  )
  const products = useLoad(JSON.stringify(productParams), (signal) =>
    getProducts(productParams, signal),
  )

  const category =
    categories.status === 'ready'
      ? categories.data.find((item) => item.slug === slug)
      : undefined

  // A category's name is only known once the categories have loaded.
  let heading: string | undefined = 'All products'
  let scopeLabel = 'All products'
  let scopeInText: string | undefined = 'the store'
  if (isCategory) {
    heading = category?.name
    scopeLabel = 'In this category'
    scopeInText = heading
  } else if (isSearch) {
    heading = `Results for “${searchQuery}”`
    scopeLabel = 'In these results'
    scopeInText = 'these results'
  }

  const isNotFound =
    isCategory &&
    ((products.status === 'error' &&
      products.error instanceof ApiError &&
      products.error.status === 404) ||
      (categories.status === 'ready' && !category))

  // "All products" works without the category list; a category page doesn't,
  // because its name comes from there.
  const hasError =
    products.status === 'error' || (isCategory && categories.status === 'error')

  // E.g. an old link to page 5 when only 3 pages are left.
  const isPastLastPage =
    products.status === 'ready' &&
    products.data.pages > 0 &&
    page > products.data.pages

  // Waiting for every request keeps the grid and the count from changing
  // twice. The page still works if the summary fails to load.
  const readyProducts =
    !hasError &&
    !isPastLastPage &&
    products.status === 'ready' &&
    categories.status !== 'loading' &&
    summary.status !== 'loading'
      ? products.data
      : null

  const isLoading = !hasError && !readyProducts

  const summaryData = summary.status === 'ready' ? summary.data : null
  const priceRange =
    summaryData?.price_min != null && summaryData.price_max != null
      ? { min: summaryData.price_min, max: summaryData.price_max }
      : null

  const titlePrefix = isNotFound ? 'Category not found' : heading

  useEffect(() => {
    document.title = titlePrefix ? `${titlePrefix} · Shop` : 'Shop'
  }, [titlePrefix])

  const location = useLocation()
  const navigationType = useNavigationType()
  const resultsRef = useRef<HTMLElement>(null)

  // Only after a click on a page link, not on reload or the Back button, which
  // return to the old scroll position (see useScrollRestoration).
  const isPageChange =
    navigationType === 'PUSH' && Boolean(location.state?.isPageChange)

  useEffect(() => {
    if (isPageChange) {
      resultsHeadingRef.current?.focus({ preventScroll: true })
    }
  }, [isPageChange, location])

  // Scrolls once the products are there: the loading state is shorter, and the
  // browser would move the page again when it grows.
  useEffect(() => {
    if (isPageChange && !isLoading) {
      resultsRef.current?.scrollIntoView()
    }
  }, [isPageChange, isLoading, location])

  const getPageSearch = (target: number) => {
    const nextParams = new URLSearchParams(searchParams)
    if (target === 1) {
      nextParams.delete('page')
    } else {
      nextParams.set('page', String(target))
    }
    return nextParams.toString()
  }

  /**
   * Changes filters or the sort in the URL and goes back to page 1. An
   * undefined value removes the parameter.
   */
  const updateParams = (changes: Record<string, string | undefined>) => {
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('page')
    // The URL may hold the prices the wrong way round. Writing them in order
    // makes removing one of them remove the price its chip shows.
    if (price.min !== undefined && price.max !== undefined) {
      nextParams.set('price_min', price.min)
      nextParams.set('price_max', price.max)
    }
    for (const [name, value] of Object.entries(changes)) {
      if (value === undefined) {
        nextParams.delete(name)
      } else {
        nextParams.set(name, value)
      }
    }
    setSearchParams(nextParams)
  }

  const applyPrice = ({ min, max }: PriceBounds) => {
    if (min !== price.min || max !== price.max) {
      updateParams({ price_min: min, price_max: max })
    }
  }

  // The clicked button disappears with its filter, so focus needs a new place.
  const removeFilters = (names: string[]) => {
    updateParams(Object.fromEntries(names.map((name) => [name, undefined])))
    resultsHeadingRef.current?.focus({ preventScroll: true })
  }

  const clearFilters = () =>
    removeFilters(activeFilters.map(({ name }) => name))

  const hasPriceFilter = price.min !== undefined || price.max !== undefined
  const noMatchesMessage =
    hasPriceFilter && priceRange
      ? `Prices in ${scopeInText} go from ${formatPriceRange(priceRange.min, priceRange.max, ' to ')}.`
      : 'Try fewer filters to see more products.'

  if (isNotFound) {
    return (
      <NotFound
        heading="Category not found"
        message="This category doesn't exist or is no longer available. Browse all products to find something else."
      />
    )
  }

  return (
    <div className="space-y-6">
      {heading && (
        <Breadcrumb current={isSearch ? 'Search results' : heading} />
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {heading && (
            <h1 className="text-h1 wrap-break-word text-ink">{heading}</h1>
          )}
          <p aria-live="polite" className="text-small text-muted">
            {isLoading && 'Loading products…'}
            {readyProducts &&
              (hasFilters && summaryData
                ? `${readyProducts.total} of ${formatProductCount(summaryData.total)}`
                : formatProductCount(readyProducts.total))}
          </p>
        </div>
        <SortSelect
          value={sort}
          onChange={(nextSort) =>
            updateParams({
              sort: nextSort === DEFAULT_SORT ? undefined : nextSort,
            })
          }
        />
      </div>

      <ActiveFilters
        filters={activeFilters}
        onRemove={(name) => removeFilters([name])}
        onClearAll={clearFilters}
      />

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {categories.status === 'loading' ? (
          // Keeps the cards in place while the panel's categories load.
          <div
            aria-hidden="true"
            className="hidden h-96 rounded-card border border-border bg-surface lg:block lg:w-60 lg:shrink-0"
          />
        ) : (
          <FiltersPanel>
            {categories.status === 'ready' && (
              <CategoryFilter categories={categories.data} />
            )}
            {/* The key clears text that wasn't applied when the scope changes. */}
            <PriceFilter
              key={JSON.stringify(scope)}
              applied={price}
              onApply={applyPrice}
              scopeLabel={scopeLabel}
              range={priceRange}
            />
            <ShowFilter
              inStock={inStock}
              onInStockChange={(checked) =>
                updateParams({ in_stock: checked ? 'true' : undefined })
              }
              inStockCount={summaryData?.in_stock_count}
              isNew={isNew}
              onIsNewChange={(checked) =>
                updateParams({ new: checked ? 'true' : undefined })
              }
              newCount={summaryData?.new_count}
            />
          </FiltersPanel>
        )}

        <section
          ref={resultsRef}
          aria-labelledby="results-heading"
          aria-busy={isLoading}
          className="relative min-w-0 flex-1 scroll-mt-4 space-y-6"
        >
          <h2
            ref={resultsHeadingRef}
            id="results-heading"
            tabIndex={-1}
            className="sr-only"
          >
            Products
          </h2>

          {hasError && (
            <Alert variant="danger">
              Couldn&apos;t load products. Check your connection and try again.
            </Alert>
          )}

          {isLoading && (
            <div aria-hidden="true" className={GRID_CLASS}>
              {Array.from({ length: SKELETON_COUNT }, (_, index) => (
                <ProductCardSkeleton key={index} />
              ))}
            </div>
          )}

          {readyProducts?.total === 0 &&
            (hasFilters ? (
              <EmptyResults
                heading="No products match these filters"
                message={noMatchesMessage}
                onClearFilters={clearFilters}
              />
            ) : (
              <EmptyResults
                heading={
                  isSearch ? 'No products found' : 'No products here yet'
                }
                message={
                  isSearch
                    ? 'Check the spelling or try a shorter word.'
                    : undefined
                }
              />
            ))}

          {readyProducts && readyProducts.total > 0 && (
            <ul className={GRID_CLASS}>
              {readyProducts.items.map((product) => (
                <li key={product.id} className="min-w-0">
                  <ProductCard product={product} showCategory={!isCategory} />
                </li>
              ))}
            </ul>
          )}

          {readyProducts && readyProducts.pages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-small text-muted">
                Showing {(page - 1) * PAGE_SIZE + 1}–
                {(page - 1) * PAGE_SIZE + readyProducts.items.length} of{' '}
                {readyProducts.total}
              </p>
              <Pagination
                page={page}
                pages={readyProducts.pages}
                getSearch={getPageSearch}
                linkState={PAGE_CHANGE_STATE}
              />
            </div>
          )}

          {isPastLastPage && (
            <Navigate
              to={{ search: getPageSearch(products.data.pages) }}
              replace
            />
          )}
        </section>
      </div>
    </div>
  )
}
