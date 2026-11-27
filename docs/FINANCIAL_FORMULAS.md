# FINCORE 360 — Financial Engineering & Mathematical Specifications

## 1. Equated Monthly Installment (EMI) — Reducing Balance Method

The primary interest calculation model in FINCORE 360 is the **Reducing Balance Method**, standard across global commercial and consumer banking.

### Mathematical Formulation
$$E = P \cdot r \cdot \frac{(1 + r)^n}{(1 + r)^n - 1}$$

Where:
- $E$ = Monthly Equated Installment (EMI)
- $P$ = Principal Loan Amount (e.g., $\$10,000.00$)
- $R$ = Annual Nominal Interest Rate in percentage (e.g., $9.5\%$)
- $r$ = Periodic Monthly Interest Rate:
  $$r = \frac{R}{12 \cdot 100}$$
- $n$ = Loan duration in months (e.g., $12, 24, 36$)

### Zero-Interest Promotional Loans Edge Case ($R = 0$)
When $R = 0$, direct evaluation of the annuity formula results in a division by zero:
$$\lim_{r \to 0} \frac{r(1+r)^n}{(1+r)^n - 1} = \frac{1}{n}$$
Therefore, the calculation engine evaluates:
$$E = \frac{P}{n}$$

---

## 2. Monthly Amortization Breakdown

For each installment month $k \in [1, n]$:

1. **Monthly Interest Component**:
   $$I_k = \text{round}(B_{k-1} \cdot r, 2)$$
   where $B_{k-1}$ is the beginning outstanding balance of month $k$.

2. **Principal Component**:
   - For regular months ($k < n$):
     $$P_k = \text{round}(E - I_k, 2)$$
   - For the terminal month ($k = n$):
     $$P_n = B_{n-1}$$
     $$E_n = P_n + I_n$$
     *This terminal reconciliation adjustment absorbs all floating-point rounding penny drift, guaranteeing that the final ending balance is exactly $\$0.00$.*

3. **Ending Balance**:
   $$B_k = \text{round}(B_{k-1} - P_k, 2)$$

---

## 3. Repayment Waterfall Allocation Rules

When a customer submits a repayment amount $A$, funds are applied in strict banking priority order:

1. **Tier 1: Accrued Late Fees & Penalties ($F$)**:
   $$A_{\text{fee}} = \min(A, F_{\text{accrued}})$$
   $$A_1 = A - A_{\text{fee}}$$

2. **Tier 2: Accrued Interest ($I$)**:
   $$A_{\text{interest}} = \min(A_1, I_{\text{accrued}})$$
   $$A_2 = A_1 - A_{\text{interest}}$$

3. **Tier 3: Outstanding Principal Reduction ($P$)**:
   $$A_{\text{principal}} = \min(A_2, P_{\text{outstanding}})$$
   $$A_{\text{overpayment}} = A_2 - A_{\text{principal}}$$

---

## 4. Late Payment Assessment Policy

An installment is classified as overdue if the current date exceeds the due date.

- **Grace Period**: 5 calendar days.
- **Penalty Formula**:
  $$\text{Penalty} = \begin{cases} 0 & \text{if } \text{Days Past Due} \le 5 \\ \max(\$25.00, 0.02 \cdot E) & \text{if } \text{Days Past Due} > 5 \end{cases}$$

---

## 5. Rounding Philosophy

All monetary calculations use half-up rounding:
$$\text{roundCurrency}(v) = \frac{\lfloor (v + \epsilon) \cdot 100 + 0.5 \rfloor}{100}$$
Where $\epsilon = \text{Number.EPSILON}$ to protect against binary floating-point representation drift (e.g. $0.1 + 0.2 \ne 0.3$).
