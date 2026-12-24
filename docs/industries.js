const tableElement = document.querySelector("#industry-table");
const errorElement = document.querySelector("#table-error");
const lastUpdatedDate = document.querySelector("#last-updated-date");

const columns = [
    {
        title: "Industry",
        field: "industry",
        minWidth: 240,
        widthGrow: 2,
    },
    {
        title: "Number of Companies",
        field: "companies",
        sorter: "number",
        minWidth: 180,
        hozAlign: "right",
        formatter: (cell) => {
            const industry = cell.getRow().getData().industry;
            const params = new URLSearchParams({ search: industry });
            const link = document.createElement("a");
            link.className = "industry-company-count";
            link.href = `./?${params}`;
            link.textContent = cell.getValue().toLocaleString("en-US");
            link.setAttribute("aria-label", `View ${industry} companies`);
            return link;
        },
    },
    {
        title: "Total Cap (B)",
        field: "totalCap",
        sorter: "number",
        minWidth: 160,
        hozAlign: "right",
        formatter: (cell) =>
            `${cell.getValue().toLocaleString("en-US", {
                style: "currency",
                currency: "USD",
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            })}B`,
    },
];

async function loadIndustries() {
    try {
        const [stocksResponse, dateResponse] = await Promise.all([
            fetch("data/stocks.json"),
            fetch("data/LastUpdated.txt"),
        ]);
        if (!stocksResponse.ok) {
            throw new Error(`Could not load stocks (${stocksResponse.status}).`);
        }
        if (!dateResponse.ok) {
            throw new Error(`Could not load last-updated date (${dateResponse.status}).`);
        }

        const [stocks, date] = await Promise.all([
            stocksResponse.json(),
            dateResponse.text(),
        ]);
        if (!Array.isArray(stocks)) {
            throw new Error("Stock data must be a JSON array.");
        }
        if (!date.trim()) {
            throw new Error("Last-updated date is empty.");
        }
        lastUpdatedDate.textContent = date.trim();

        const industries = new Map();
        stocks.forEach((stock) => {
            const industry = String(stock.industry ?? "").trim() || "Industry unavailable";
            const summary = industries.get(industry) ?? { industry, companies: 0, totalCap: 0 };
            summary.companies += 1;
            if (Number.isFinite(stock.mcapbillion)) summary.totalCap += stock.mcapbillion;
            industries.set(industry, summary);
        });

        new Tabulator(tableElement, {
            data: [...industries.values()],
            columns,
            columnDefaults: { resizable: false },
            layout: "fitColumns",
            height: "100%",
            responsiveLayout: "hide",
            placeholder: "No industry data is available.",
            initialSort: [{ column: "companies", dir: "desc" }],
        });
    } catch (error) {
        lastUpdatedDate.textContent = "Unavailable";
        errorElement.textContent = error instanceof Error
            ? error.message
            : "An unexpected error occurred while loading industries.";
        errorElement.hidden = false;
    }
}

loadIndustries();
