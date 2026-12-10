package com.school.common;

import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
public class PageResponse<T> {

    private List<T> content;
    private long totalElements;
    private int totalPages;
    private int size;
    private int number;
    private boolean first;
    private boolean last;
    private boolean empty;

    public PageResponse(List<T> content, int number, int size, long totalElements) {
        int safeSize = size > 0 ? size : 20;
        int safePage = Math.max(0, number);
        int computedPages = totalElements == 0 ? 0 : (int) Math.ceil((double) totalElements / safeSize);

        this.content = content;
        this.totalElements = totalElements;
        this.totalPages = computedPages;
        this.size = safeSize;
        this.number = safePage;
        this.first = safePage == 0;
        this.last = totalElements == 0 || safePage >= computedPages - 1;
        this.empty = content == null || content.isEmpty();
    }
}
