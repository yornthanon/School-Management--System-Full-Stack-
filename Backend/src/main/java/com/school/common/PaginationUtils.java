package com.school.common;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

public final class PaginationUtils {

    private PaginationUtils() {
    }

    public static <T> PageResponse<T> paginateAndSort(
            List<T> items,
            int page,
            int size,
            String sortParam,
            Map<String, Function<T, Comparable<?>>> sortExtractors
    ) {
        int safePage = Math.max(0, page);
        int safeSize = size > 0 ? Math.min(size, 100) : 20;

        List<T> sorted = new ArrayList<>(items);
        if (sortParam != null && !sortParam.isBlank() && sortExtractors != null) {
            String[] parts = sortParam.trim().split(",");
            String field = parts[0].trim();
            boolean desc = parts.length > 1 && "desc".equalsIgnoreCase(parts[1].trim());
            Function<T, Comparable<?>> extractor = sortExtractors.get(field);
            if (extractor != null) {
                Comparator<T> comparator = (a, b) -> {
                    Comparable<?> av = extractor.apply(a);
                    Comparable<?> bv = extractor.apply(b);
                    if (av == null && bv == null) return 0;
                    if (av == null) return desc ? 1 : -1;
                    if (bv == null) return desc ? -1 : 1;
                    int cmp;
                    if (av instanceof Number an && bv instanceof Number bn) {
                        cmp = Double.compare(an.doubleValue(), bn.doubleValue());
                    } else {
                        cmp = av.toString().compareToIgnoreCase(bv.toString());
                    }
                    return desc ? -cmp : cmp;
                };
                sorted.sort(comparator);
            }
        }

        long total = sorted.size();
        int fromIndex = Math.min(safePage * safeSize, sorted.size());
        int toIndex = Math.min(fromIndex + safeSize, sorted.size());
        List<T> slice = sorted.subList(fromIndex, toIndex);

        return new PageResponse<>(slice, safePage, safeSize, total);
    }
}
