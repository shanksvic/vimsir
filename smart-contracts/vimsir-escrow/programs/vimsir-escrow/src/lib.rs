use anchor_lang::prelude::*;
use anchor_spl::token::{self, CloseAccount, Mint, Token, TokenAccount, Transfer};

// Solana Playground automatically replaces this placeholder ID when you build.
declare_id!("DBk75Q2oZGobcTNPenKYVm5kZjaUD9LpDhf7ysGocBQ5");

/// Number of seconds in one day (used to compute Rental expiration timestamps).
pub const SECONDS_PER_DAY: i64 = 86_400;
/// Basis points denominator (10_000 bps = 100%).
pub const BPS_DENOMINATOR: u128 = 10_000;
/// Maximum allowed fee in basis points (100%).
pub const MAX_FEE_BPS: u16 = 10_000;
/// Minimum and maximum rental durations in days.
pub const MIN_RENT_DAYS: u8 = 1;
pub const MAX_RENT_DAYS: u8 = 30;
/// Optional buyer rating bounds (1-5 stars).
pub const MIN_RATING: u8 = 1;
pub const MAX_RATING: u8 = 5;
/// Expected SPL decimals for USDC (devnet test mint & mainnet USDC both use 6).
pub const USDC_DECIMALS: u8 = 6;

/// PDA seed prefixes (keep in sync with frontend & tests).
pub const CONFIG_SEED: &[u8] = b"config";
pub const LISTING_SEED: &[u8] = b"listing";
pub const PURCHASE_SEED: &[u8] = b"purchase";
pub const VAULT_SEED: &[u8] = b"vault";
pub const VAULT_AUTHORITY_SEED: &[u8] = b"vault_authority";

#[program]
pub mod vimsir_escrow {
    use super::*;

    /// Initializes the global protocol configuration PDA once.
    /// Sets the platform treasury, oracle signer, accepted 6-decimal USDC mint,
    /// fee rate in basis points (default 500 = 5%), and trial window in seconds
    /// (default 86_400 = 24h, 120 = demo, 1-3 = automated tests).
    pub fn initialize_config(
        ctx: Context<InitializeConfig>,
        fee_bps: u16,
        trial_window_secs: i64,
    ) -> Result<()> {
        validate_config_params(
            fee_bps,
            trial_window_secs,
            ctx.accounts.treasury.key(),
            ctx.accounts.oracle.key(),
            ctx.accounts.admin.key(),
            &ctx.accounts.usdc_mint,
        )?;

        let config = &mut ctx.accounts.config;
        config.admin = ctx.accounts.admin.key();
        config.treasury = ctx.accounts.treasury.key();
        config.oracle = ctx.accounts.oracle.key();
        config.usdc_mint = ctx.accounts.usdc_mint.key();
        config.fee_bps = fee_bps;
        config.trial_window_secs = trial_window_secs;
        config.bump = ctx.bumps.config;

        emit!(ConfigInitialized {
            admin: config.admin,
            treasury: config.treasury,
            oracle: config.oracle,
            usdc_mint: config.usdc_mint,
            fee_bps: config.fee_bps,
            trial_window_secs: config.trial_window_secs,
        });

        Ok(())
    }

    /// Allows the protocol admin to update fee rate, trial window (e.g. demo vs prod),
    /// treasury, oracle, accepted USDC mint, or admin authority.
    /// Existing escrows keep the fee_bps, trial_window_secs, and usdc_mint snapshotted
    /// at purchase time so mid-escrow config edits cannot harm active buyers or builders.
    pub fn update_config(
        ctx: Context<UpdateConfig>,
        fee_bps: Option<u16>,
        trial_window_secs: Option<i64>,
        treasury: Option<Pubkey>,
        oracle: Option<Pubkey>,
        new_admin: Option<Pubkey>,
    ) -> Result<()> {
        let config = &mut ctx.accounts.config;

        let next_fee_bps = fee_bps.unwrap_or(config.fee_bps);
        let next_trial_window = trial_window_secs.unwrap_or(config.trial_window_secs);
        let next_treasury = treasury.unwrap_or(config.treasury);
        let next_oracle = oracle.unwrap_or(config.oracle);
        let next_admin = new_admin.unwrap_or(config.admin);

        validate_config_params(
            next_fee_bps,
            next_trial_window,
            next_treasury,
            next_oracle,
            next_admin,
            &ctx.accounts.usdc_mint,
        )?;

        config.fee_bps = next_fee_bps;
        config.trial_window_secs = next_trial_window;
        config.treasury = next_treasury;
        config.oracle = next_oracle;
        config.usdc_mint = ctx.accounts.usdc_mint.key();
        config.admin = next_admin;

        emit!(ConfigUpdated {
            admin: config.admin,
            treasury: config.treasury,
            oracle: config.oracle,
            usdc_mint: config.usdc_mint,
            fee_bps: config.fee_bps,
            trial_window_secs: config.trial_window_secs,
        });

        Ok(())
    }

    /// Creates a builder's listing PDA with optional Rental (1-30 days) and/or
    /// lifetime License pricing in USDC base units (6 decimals).
    pub fn create_listing(
        ctx: Context<CreateListing>,
        listing_id: u64,
        rent_price: u64,
        rent_days: u8,
        buy_price: u64,
        active: bool,
    ) -> Result<()> {
        validate_listing_terms(rent_price, rent_days, buy_price)?;

        let listing = &mut ctx.accounts.listing;
        listing.creator = ctx.accounts.creator.key();
        listing.listing_id = listing_id;
        listing.rent_price = rent_price;
        listing.buy_price = buy_price;
        listing.rent_days = rent_days;
        listing.active = active;
        listing.bump = ctx.bumps.listing;

        emit!(ListingCreated {
            listing: listing.key(),
            creator: listing.creator,
            listing_id: listing.listing_id,
            rent_price: listing.rent_price,
            rent_days: listing.rent_days,
            buy_price: listing.buy_price,
            active: listing.active,
        });

        Ok(())
    }

    /// Allows the listing creator to edit prices, rental duration, or active status.
    /// Existing escrows snapshot price at purchase time and are unaffected by edits here.
    pub fn update_listing(
        ctx: Context<UpdateListing>,
        rent_price: Option<u64>,
        rent_days: Option<u8>,
        buy_price: Option<u64>,
        active: Option<bool>,
    ) -> Result<()> {
        let listing = &mut ctx.accounts.listing;

        let next_rent_price = rent_price.unwrap_or(listing.rent_price);
        let next_rent_days = rent_days.unwrap_or(listing.rent_days);
        let next_buy_price = buy_price.unwrap_or(listing.buy_price);
        let next_active = active.unwrap_or(listing.active);

        validate_listing_terms(next_rent_price, next_rent_days, next_buy_price)?;

        listing.rent_price = next_rent_price;
        listing.rent_days = next_rent_days;
        listing.buy_price = next_buy_price;
        listing.active = next_active;

        emit!(ListingUpdated {
            listing: listing.key(),
            creator: listing.creator,
            rent_price: listing.rent_price,
            rent_days: listing.rent_days,
            buy_price: listing.buy_price,
            active: listing.active,
        });

        Ok(())
    }

    /// Starts an escrow for an active listing by snapshotting its price, creating the
    /// Purchase state PDA and Vault PDA token account, and transferring USDC from the
    /// buyer into the vault.
    pub fn purchase(ctx: Context<PurchaseEscrow>, kind: PurchaseKind, nonce: u64) -> Result<()> {
        let listing = &ctx.accounts.listing;
        let config = &ctx.accounts.config;

        let amount = match kind {
            PurchaseKind::Rental => {
                require!(listing.rent_price > 0, EscrowError::RentalNotAvailable);
                require!(
                    (MIN_RENT_DAYS..=MAX_RENT_DAYS).contains(&listing.rent_days),
                    EscrowError::InvalidRentDays
                );
                listing.rent_price
            }
            PurchaseKind::License => {
                require!(listing.buy_price > 0, EscrowError::LicenseNotAvailable);
                listing.buy_price
            }
        };

        let now = Clock::get()?.unix_timestamp;
        let expires_at = match kind {
            PurchaseKind::Rental => {
                let duration_secs = (listing.rent_days as i64)
                    .checked_mul(SECONDS_PER_DAY)
                    .ok_or(EscrowError::MathOverflow)?;
                now.checked_add(duration_secs)
                    .ok_or(EscrowError::MathOverflow)?
            }
            PurchaseKind::License => 0,
        };

        // Lock buyer's USDC into the program-owned vault PDA token account.
        let transfer_accounts = Transfer {
            from: ctx.accounts.buyer_token_account.to_account_info(),
            to: ctx.accounts.vault.to_account_info(),
            authority: ctx.accounts.buyer.to_account_info(),
        };
        let cpi_ctx = CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            transfer_accounts,
        );
        token::transfer(cpi_ctx, amount)?;

        let purchase = &mut ctx.accounts.purchase;
        purchase.buyer = ctx.accounts.buyer.key();
        purchase.listing = listing.key();
        purchase.creator = listing.creator;
        purchase.usdc_mint = config.usdc_mint;
        purchase.nonce = nonce;
        purchase.kind = kind;
        purchase.status = EscrowStatus::Escrowed;
        purchase.amount = amount;
        purchase.fee_bps = config.fee_bps;
        purchase.trial_window_secs = config.trial_window_secs;
        purchase.created_at = now;
        purchase.expires_at = expires_at;
        purchase.first_used_at = 0;
        purchase.rating = None;
        purchase.bump = ctx.bumps.purchase;

        emit!(PurchaseCreated {
            purchase: purchase.key(),
            listing: purchase.listing,
            vault: ctx.accounts.vault.key(),
            buyer: purchase.buyer,
            creator: purchase.creator,
            nonce: purchase.nonce,
            kind: purchase.kind,
            amount: purchase.amount,
            fee_bps: purchase.fee_bps,
            trial_window_secs: purchase.trial_window_secs,
            created_at: purchase.created_at,
            expires_at: purchase.expires_at,
        });

        Ok(())
    }

    /// Oracle-only instruction triggered after the first successful HTTP 200 run.
    /// Sets `first_used_at` once so refunds are permanently blocked.
    /// Cannot be called twice or when access is not active (e.g. Refunded / expired).
    pub fn mark_used(ctx: Context<MarkUsed>) -> Result<()> {
        let purchase = &mut ctx.accounts.purchase;
        let now = Clock::get()?.unix_timestamp;

        require!(purchase.first_used_at == 0, EscrowError::AlreadyUsed);
        require!(purchase.has_access(now), EscrowError::AccessDenied);

        purchase.first_used_at = now;

        emit!(PurchaseMarkedUsed {
            purchase: purchase.key(),
            oracle: ctx.accounts.oracle.key(),
            first_used_at: purchase.first_used_at,
        });

        Ok(())
    }

    /// Buyer-only instruction callable anytime while `Escrowed` (with optional 1-5 rating).
    /// Transitions status to `Released`, pays `amount - fee` to the builder and `fee` to
    /// the platform treasury, and cleanly closes the vault token account.
    /// Note: The Purchase state PDA persists in terminal `Released` status so the gateway
    /// can continue enforcing the Access Rule (`status == Released` + Rental expiry).
    pub fn approve(ctx: Context<Approve>, rating: Option<u8>) -> Result<()> {
        if let Some(score) = rating {
            require!(
                (MIN_RATING..=MAX_RATING).contains(&score),
                EscrowError::InvalidRating
            );
        }

        let purchase = &mut ctx.accounts.purchase;
        require!(
            purchase.status == EscrowStatus::Escrowed,
            EscrowError::InvalidEscrowState
        );

        let now = Clock::get()?.unix_timestamp;
        let amount = purchase.amount;
        let fee_bps = purchase.fee_bps;

        // Effects first (CEI pattern) to guard against double-release.
        purchase.status = EscrowStatus::Released;
        purchase.rating = rating;

        let (fee, builder_amount) = release_vault_and_close(
            amount,
            fee_bps,
            &ctx.accounts.vault,
            &ctx.accounts.builder_token_account,
            &ctx.accounts.treasury_token_account,
            &ctx.accounts.buyer.to_account_info(),
            &ctx.accounts.vault_authority,
            ctx.bumps.vault_authority,
            &ctx.accounts.token_program,
        )?;

        emit!(EscrowReleased {
            purchase: purchase.key(),
            listing: purchase.listing,
            buyer: purchase.buyer,
            creator: purchase.creator,
            treasury: ctx.accounts.config.treasury,
            amount,
            fee,
            builder_amount,
            via_approval: true,
            rating,
            timestamp: now,
        });

        Ok(())
    }

    /// Builder-only instruction callable once `now > created_at + trial_window_secs`
    /// while status is still `Escrowed`. Transitions status to `Released`, splits funds
    /// between builder (`amount - fee`) and treasury (`fee`), and closes the vault.
    pub fn claim_after_window(ctx: Context<ClaimAfterWindow>) -> Result<()> {
        let purchase = &mut ctx.accounts.purchase;
        require!(
            purchase.status == EscrowStatus::Escrowed,
            EscrowError::InvalidEscrowState
        );

        let now = Clock::get()?.unix_timestamp;
        let window_end = purchase
            .created_at
            .checked_add(purchase.trial_window_secs)
            .ok_or(EscrowError::MathOverflow)?;
        require!(now > window_end, EscrowError::TrialWindowActive);

        let amount = purchase.amount;
        let fee_bps = purchase.fee_bps;

        // Effects first (CEI pattern) to guard against double-claim.
        purchase.status = EscrowStatus::Released;

        let (fee, builder_amount) = release_vault_and_close(
            amount,
            fee_bps,
            &ctx.accounts.vault,
            &ctx.accounts.builder_token_account,
            &ctx.accounts.treasury_token_account,
            &ctx.accounts.buyer.to_account_info(),
            &ctx.accounts.vault_authority,
            ctx.bumps.vault_authority,
            &ctx.accounts.token_program,
        )?;

        emit!(EscrowReleased {
            purchase: purchase.key(),
            listing: purchase.listing,
            buyer: purchase.buyer,
            creator: purchase.creator,
            treasury: ctx.accounts.config.treasury,
            amount,
            fee,
            builder_amount,
            via_approval: false,
            rating: None,
            timestamp: now,
        });

        Ok(())
    }

    /// Buyer-only instruction callable while `Escrowed`, `now <= created_at + trial_window_secs`,
    /// and `first_used_at == 0`. Returns 100% of locked USDC to the buyer, sets terminal
    /// status `Refunded` (revoking access), and cleanly closes the vault token account.
    pub fn refund(ctx: Context<Refund>) -> Result<()> {
        let purchase = &mut ctx.accounts.purchase;
        require!(
            purchase.status == EscrowStatus::Escrowed,
            EscrowError::InvalidEscrowState
        );
        require!(
            purchase.first_used_at == 0,
            EscrowError::RefundBlockedAfterUse
        );

        let now = Clock::get()?.unix_timestamp;
        let window_end = purchase
            .created_at
            .checked_add(purchase.trial_window_secs)
            .ok_or(EscrowError::MathOverflow)?;
        require!(now <= window_end, EscrowError::TrialWindowExpired);

        let vault_balance = ctx.accounts.vault.amount;
        require!(
            vault_balance >= purchase.amount,
            EscrowError::InsufficientVaultBalance
        );

        // Effects first (CEI pattern) so Refunded is final and cannot be replayed.
        purchase.status = EscrowStatus::Refunded;

        let authority_bump = [ctx.bumps.vault_authority];
        let signer_seeds: &[&[&[u8]]] = &[&[VAULT_AUTHORITY_SEED, &authority_bump]];

        // Return 100% of vault balance (including any accidental dust) so vault reaches 0.
        if vault_balance > 0 {
            let transfer_accounts = Transfer {
                from: ctx.accounts.vault.to_account_info(),
                to: ctx.accounts.buyer_token_account.to_account_info(),
                authority: ctx.accounts.vault_authority.to_account_info(),
            };
            let transfer_ctx = CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                transfer_accounts,
                signer_seeds,
            );
            token::transfer(transfer_ctx, vault_balance)?;
        }

        // Cleanly close the empty vault token account and return rent lamports to buyer.
        let close_accounts = CloseAccount {
            account: ctx.accounts.vault.to_account_info(),
            destination: ctx.accounts.buyer.to_account_info(),
            authority: ctx.accounts.vault_authority.to_account_info(),
        };
        let close_ctx = CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            close_accounts,
            signer_seeds,
        );
        token::close_account(close_ctx)?;

        emit!(EscrowRefunded {
            purchase: purchase.key(),
            listing: purchase.listing,
            buyer: purchase.buyer,
            amount: purchase.amount,
            timestamp: now,
        });

        Ok(())
    }
}

/// Validates global config values.
fn validate_config_params(
    fee_bps: u16,
    trial_window_secs: i64,
    treasury: Pubkey,
    oracle: Pubkey,
    admin: Pubkey,
    usdc_mint: &Account<Mint>,
) -> Result<()> {
    require!(fee_bps <= MAX_FEE_BPS, EscrowError::InvalidFeeBps);
    require!(trial_window_secs > 0, EscrowError::InvalidTrialWindow);
    require!(treasury != Pubkey::default(), EscrowError::InvalidTreasury);
    require!(oracle != Pubkey::default(), EscrowError::InvalidOracle);
    require!(admin != Pubkey::default(), EscrowError::InvalidAdmin);
    require!(
        usdc_mint.decimals == USDC_DECIMALS,
        EscrowError::InvalidMintDecimals
    );
    Ok(())
}

/// Validates listing pricing and rental duration bounds.
fn validate_listing_terms(rent_price: u64, rent_days: u8, buy_price: u64) -> Result<()> {
    require!(rent_price > 0 || buy_price > 0, EscrowError::InvalidPrice);
    if rent_price > 0 {
        require!(
            (MIN_RENT_DAYS..=MAX_RENT_DAYS).contains(&rent_days),
            EscrowError::InvalidRentDays
        );
    }
    Ok(())
}

/// Calculates `amount * fee_bps / 10_000` safely in u128 to prevent intermediate overflow.
fn calculate_fee(amount: u64, fee_bps: u16) -> Result<u64> {
    let fee_u128 = (amount as u128)
        .checked_mul(fee_bps as u128)
        .ok_or(EscrowError::MathOverflow)?
        .checked_div(BPS_DENOMINATOR)
        .ok_or(EscrowError::MathOverflow)?;
    u64::try_from(fee_u128).map_err(|_| error!(EscrowError::MathOverflow))
}

/// Shared payout and vault closure routine used by both `approve` and `claim_after_window`.
#[allow(clippy::too_many_arguments)]
fn release_vault_and_close<'info>(
    amount: u64,
    fee_bps: u16,
    vault: &Account<'info, TokenAccount>,
    builder_token_account: &Account<'info, TokenAccount>,
    treasury_token_account: &Account<'info, TokenAccount>,
    rent_destination: &AccountInfo<'info>,
    vault_authority: &UncheckedAccount<'info>,
    vault_authority_bump: u8,
    token_program: &Program<'info, Token>,
) -> Result<(u64, u64)> {
    let vault_balance = vault.amount;
    require!(
        vault_balance >= amount,
        EscrowError::InsufficientVaultBalance
    );

    let fee = calculate_fee(amount, fee_bps)?;
    let builder_amount = amount.checked_sub(fee).ok_or(EscrowError::MathOverflow)?;

    // Sweep any accidental extra token dust sent directly to the vault so close_account
    // cannot be griefed by a 1-lamport SPL token donation.
    let extra_dust = vault_balance
        .checked_sub(amount)
        .ok_or(EscrowError::MathOverflow)?;
    let treasury_transfer_amount = fee.checked_add(extra_dust).ok_or(EscrowError::MathOverflow)?;

    let bump_slice = [vault_authority_bump];
    let signer_seeds: &[&[&[u8]]] = &[&[VAULT_AUTHORITY_SEED, &bump_slice]];

    if builder_amount > 0 {
        let builder_accounts = Transfer {
            from: vault.to_account_info(),
            to: builder_token_account.to_account_info(),
            authority: vault_authority.to_account_info(),
        };
        let builder_ctx = CpiContext::new_with_signer(
            token_program.to_account_info(),
            builder_accounts,
            signer_seeds,
        );
        token::transfer(builder_ctx, builder_amount)?;
    }

    if treasury_transfer_amount > 0 {
        let treasury_accounts = Transfer {
            from: vault.to_account_info(),
            to: treasury_token_account.to_account_info(),
            authority: vault_authority.to_account_info(),
        };
        let treasury_ctx = CpiContext::new_with_signer(
            token_program.to_account_info(),
            treasury_accounts,
            signer_seeds,
        );
        token::transfer(treasury_ctx, treasury_transfer_amount)?;
    }

    // Close the empty vault token account and return its SOL rent to the buyer.
    let close_accounts = CloseAccount {
        account: vault.to_account_info(),
        destination: rent_destination.clone(),
        authority: vault_authority.to_account_info(),
    };
    let close_ctx = CpiContext::new_with_signer(
        token_program.to_account_info(),
        close_accounts,
        signer_seeds,
    );
    token::close_account(close_ctx)?;

    Ok((fee, builder_amount))
}

// ============================================================================
// Account Validation Contexts
// ============================================================================

#[derive(Accounts)]
pub struct InitializeConfig<'info> {
    #[account(
        init,
        payer = admin,
        space = 8 + Config::INIT_SPACE,
        seeds = [CONFIG_SEED],
        bump
    )]
    pub config: Account<'info, Config>,

    #[account(mut)]
    pub admin: Signer<'info>,

    /// CHECK: Treasury wallet address stored in config; checked non-default in handler.
    pub treasury: UncheckedAccount<'info>,

    /// CHECK: Oracle signer address stored in config; checked non-default in handler.
    pub oracle: UncheckedAccount<'info>,

    pub usdc_mint: Account<'info, Mint>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateConfig<'info> {
    #[account(
        mut,
        seeds = [CONFIG_SEED],
        bump = config.bump,
        has_one = admin @ EscrowError::UnauthorizedAdmin
    )]
    pub config: Account<'info, Config>,

    pub admin: Signer<'info>,

    pub usdc_mint: Account<'info, Mint>,
}

#[derive(Accounts)]
#[instruction(listing_id: u64)]
pub struct CreateListing<'info> {
    #[account(
        init,
        payer = creator,
        space = 8 + Listing::INIT_SPACE,
        seeds = [LISTING_SEED, creator.key().as_ref(), &listing_id.to_le_bytes()],
        bump
    )]
    pub listing: Account<'info, Listing>,

    #[account(mut)]
    pub creator: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateListing<'info> {
    #[account(
        mut,
        seeds = [LISTING_SEED, creator.key().as_ref(), &listing.listing_id.to_le_bytes()],
        bump = listing.bump,
        has_one = creator @ EscrowError::UnauthorizedCreator
    )]
    pub listing: Account<'info, Listing>,

    pub creator: Signer<'info>,
}

#[derive(Accounts)]
#[instruction(_kind: PurchaseKind, nonce: u64)]
pub struct PurchaseEscrow<'info> {
    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump
    )]
    pub config: Account<'info, Config>,

    #[account(
        seeds = [LISTING_SEED, listing.creator.as_ref(), &listing.listing_id.to_le_bytes()],
        bump = listing.bump,
        constraint = listing.active @ EscrowError::ListingInactive
    )]
    pub listing: Account<'info, Listing>,

    #[account(
        init,
        payer = buyer,
        space = 8 + Purchase::INIT_SPACE,
        seeds = [PURCHASE_SEED, listing.key().as_ref(), buyer.key().as_ref(), &nonce.to_le_bytes()],
        bump
    )]
    pub purchase: Account<'info, Purchase>,

    /// CHECK: Program PDA authority controlling all escrow vaults.
    #[account(
        seeds = [VAULT_AUTHORITY_SEED],
        bump
    )]
    pub vault_authority: UncheckedAccount<'info>,

    #[account(
        init,
        payer = buyer,
        token::mint = usdc_mint,
        token::authority = vault_authority,
        seeds = [VAULT_SEED, purchase.key().as_ref()],
        bump
    )]
    pub vault: Account<'info, TokenAccount>,

    #[account(address = config.usdc_mint @ EscrowError::InvalidMint)]
    pub usdc_mint: Account<'info, Mint>,

    #[account(mut)]
    pub buyer: Signer<'info>,

    #[account(
        mut,
        constraint = buyer_token_account.owner == buyer.key() @ EscrowError::InvalidTokenOwner,
        constraint = buyer_token_account.mint == config.usdc_mint @ EscrowError::InvalidMint
    )]
    pub buyer_token_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct MarkUsed<'info> {
    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump,
        has_one = oracle @ EscrowError::UnauthorizedOracle
    )]
    pub config: Account<'info, Config>,

    #[account(
        mut,
        seeds = [PURCHASE_SEED, purchase.listing.as_ref(), purchase.buyer.as_ref(), &purchase.nonce.to_le_bytes()],
        bump = purchase.bump
    )]
    pub purchase: Account<'info, Purchase>,

    pub oracle: Signer<'info>,
}

#[derive(Accounts)]
pub struct Approve<'info> {
    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump
    )]
    pub config: Account<'info, Config>,

    #[account(
        mut,
        seeds = [PURCHASE_SEED, purchase.listing.as_ref(), purchase.buyer.as_ref(), &purchase.nonce.to_le_bytes()],
        bump = purchase.bump,
        has_one = buyer @ EscrowError::UnauthorizedBuyer
    )]
    pub purchase: Account<'info, Purchase>,

    /// CHECK: Program PDA authority controlling all escrow vaults.
    #[account(
        seeds = [VAULT_AUTHORITY_SEED],
        bump
    )]
    pub vault_authority: UncheckedAccount<'info>,

    #[account(
        mut,
        seeds = [VAULT_SEED, purchase.key().as_ref()],
        bump,
        constraint = vault.mint == purchase.usdc_mint @ EscrowError::InvalidMint,
        constraint = vault.owner == vault_authority.key() @ EscrowError::InvalidVaultAuthority
    )]
    pub vault: Account<'info, TokenAccount>,

    #[account(mut)]
    pub buyer: Signer<'info>,

    #[account(
        mut,
        constraint = builder_token_account.owner == purchase.creator @ EscrowError::InvalidBuilderTokenAccount,
        constraint = builder_token_account.mint == purchase.usdc_mint @ EscrowError::InvalidMint
    )]
    pub builder_token_account: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = treasury_token_account.owner == config.treasury @ EscrowError::InvalidTreasuryTokenAccount,
        constraint = treasury_token_account.mint == purchase.usdc_mint @ EscrowError::InvalidMint
    )]
    pub treasury_token_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct ClaimAfterWindow<'info> {
    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump
    )]
    pub config: Account<'info, Config>,

    #[account(
        mut,
        seeds = [PURCHASE_SEED, purchase.listing.as_ref(), purchase.buyer.as_ref(), &purchase.nonce.to_le_bytes()],
        bump = purchase.bump,
        has_one = creator @ EscrowError::UnauthorizedCreator,
        has_one = buyer @ EscrowError::InvalidBuyer
    )]
    pub purchase: Account<'info, Purchase>,

    /// CHECK: Program PDA authority controlling all escrow vaults.
    #[account(
        seeds = [VAULT_AUTHORITY_SEED],
        bump
    )]
    pub vault_authority: UncheckedAccount<'info>,

    #[account(
        mut,
        seeds = [VAULT_SEED, purchase.key().as_ref()],
        bump,
        constraint = vault.mint == purchase.usdc_mint @ EscrowError::InvalidMint,
        constraint = vault.owner == vault_authority.key() @ EscrowError::InvalidVaultAuthority
    )]
    pub vault: Account<'info, TokenAccount>,

    pub creator: Signer<'info>,

    /// CHECK: Verified via `purchase.has_one = buyer`; receives closed vault SOL rent.
    #[account(mut)]
    pub buyer: UncheckedAccount<'info>,

    #[account(
        mut,
        constraint = builder_token_account.owner == purchase.creator @ EscrowError::InvalidBuilderTokenAccount,
        constraint = builder_token_account.mint == purchase.usdc_mint @ EscrowError::InvalidMint
    )]
    pub builder_token_account: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = treasury_token_account.owner == config.treasury @ EscrowError::InvalidTreasuryTokenAccount,
        constraint = treasury_token_account.mint == purchase.usdc_mint @ EscrowError::InvalidMint
    )]
    pub treasury_token_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct Refund<'info> {
    #[account(
        mut,
        seeds = [PURCHASE_SEED, purchase.listing.as_ref(), purchase.buyer.as_ref(), &purchase.nonce.to_le_bytes()],
        bump = purchase.bump,
        has_one = buyer @ EscrowError::UnauthorizedBuyer
    )]
    pub purchase: Account<'info, Purchase>,

    /// CHECK: Program PDA authority controlling all escrow vaults.
    #[account(
        seeds = [VAULT_AUTHORITY_SEED],
        bump
    )]
    pub vault_authority: UncheckedAccount<'info>,

    #[account(
        mut,
        seeds = [VAULT_SEED, purchase.key().as_ref()],
        bump,
        constraint = vault.mint == purchase.usdc_mint @ EscrowError::InvalidMint,
        constraint = vault.owner == vault_authority.key() @ EscrowError::InvalidVaultAuthority
    )]
    pub vault: Account<'info, TokenAccount>,

    #[account(mut)]
    pub buyer: Signer<'info>,

    #[account(
        mut,
        constraint = buyer_token_account.owner == buyer.key() @ EscrowError::InvalidTokenOwner,
        constraint = buyer_token_account.mint == purchase.usdc_mint @ EscrowError::InvalidMint
    )]
    pub buyer_token_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

// ============================================================================
// On-Chain State & Enums
// ============================================================================

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    pub treasury: Pubkey,
    pub oracle: Pubkey,
    pub usdc_mint: Pubkey,
    pub fee_bps: u16,
    pub trial_window_secs: i64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Listing {
    pub creator: Pubkey,
    pub listing_id: u64,
    pub rent_price: u64,
    pub buy_price: u64,
    pub rent_days: u8,
    pub active: bool,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Purchase {
    pub buyer: Pubkey,
    pub listing: Pubkey,
    pub creator: Pubkey,
    pub usdc_mint: Pubkey,
    pub nonce: u64,
    pub kind: PurchaseKind,
    pub status: EscrowStatus,
    pub amount: u64,
    pub fee_bps: u16,
    pub trial_window_secs: i64,
    pub created_at: i64,
    pub expires_at: i64,
    pub first_used_at: i64,
    pub rating: Option<u8>,
    pub bump: u8,
}

impl Purchase {
    /// Evaluates the Vimsir Access Rule:
    /// Access is granted while status is Escrowed or Released AND either
    /// kind == License or (kind == Rental and now < expires_at).
    pub fn has_access(&self, now: i64) -> bool {
        let status_ok = matches!(self.status, EscrowStatus::Escrowed | EscrowStatus::Released);
        let term_ok = match self.kind {
            PurchaseKind::License => true,
            PurchaseKind::Rental => now < self.expires_at,
        };
        status_ok && term_ok
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum PurchaseKind {
    Rental,
    License,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum EscrowStatus {
    Escrowed,
    Released,
    Refunded,
}

// ============================================================================
// Events
// ============================================================================

#[event]
pub struct ConfigInitialized {
    pub admin: Pubkey,
    pub treasury: Pubkey,
    pub oracle: Pubkey,
    pub usdc_mint: Pubkey,
    pub fee_bps: u16,
    pub trial_window_secs: i64,
}

#[event]
pub struct ConfigUpdated {
    pub admin: Pubkey,
    pub treasury: Pubkey,
    pub oracle: Pubkey,
    pub usdc_mint: Pubkey,
    pub fee_bps: u16,
    pub trial_window_secs: i64,
}

#[event]
pub struct ListingCreated {
    pub listing: Pubkey,
    pub creator: Pubkey,
    pub listing_id: u64,
    pub rent_price: u64,
    pub rent_days: u8,
    pub buy_price: u64,
    pub active: bool,
}

#[event]
pub struct ListingUpdated {
    pub listing: Pubkey,
    pub creator: Pubkey,
    pub rent_price: u64,
    pub rent_days: u8,
    pub buy_price: u64,
    pub active: bool,
}

#[event]
pub struct PurchaseCreated {
    pub purchase: Pubkey,
    pub listing: Pubkey,
    pub vault: Pubkey,
    pub buyer: Pubkey,
    pub creator: Pubkey,
    pub nonce: u64,
    pub kind: PurchaseKind,
    pub amount: u64,
    pub fee_bps: u16,
    pub trial_window_secs: i64,
    pub created_at: i64,
    pub expires_at: i64,
}

#[event]
pub struct PurchaseMarkedUsed {
    pub purchase: Pubkey,
    pub oracle: Pubkey,
    pub first_used_at: i64,
}

#[event]
pub struct EscrowReleased {
    pub purchase: Pubkey,
    pub listing: Pubkey,
    pub buyer: Pubkey,
    pub creator: Pubkey,
    pub treasury: Pubkey,
    pub amount: u64,
    pub fee: u64,
    pub builder_amount: u64,
    pub via_approval: bool,
    pub rating: Option<u8>,
    pub timestamp: i64,
}

#[event]
pub struct EscrowRefunded {
    pub purchase: Pubkey,
    pub listing: Pubkey,
    pub buyer: Pubkey,
    pub amount: u64,
    pub timestamp: i64,
}

// ============================================================================
// Errors
// ============================================================================

#[error_code]
pub enum EscrowError {
    #[msg("Fee basis points cannot exceed 10000 (100%).")]
    InvalidFeeBps,
    #[msg("Trial window seconds must be greater than zero.")]
    InvalidTrialWindow,
    #[msg("Treasury public key cannot be the default address.")]
    InvalidTreasury,
    #[msg("Oracle public key cannot be the default address.")]
    InvalidOracle,
    #[msg("Admin public key cannot be the default address.")]
    InvalidAdmin,
    #[msg("USDC mint must have exactly 6 decimals.")]
    InvalidMintDecimals,
    #[msg("Token mint does not match the expected USDC mint.")]
    InvalidMint,
    #[msg("Listing must have a non-zero rent_price or buy_price.")]
    InvalidPrice,
    #[msg("Rental duration must be between 1 and 30 days.")]
    InvalidRentDays,
    #[msg("Listing is not active.")]
    ListingInactive,
    #[msg("Rental option is not enabled for this listing.")]
    RentalNotAvailable,
    #[msg("License option is not enabled for this listing.")]
    LicenseNotAvailable,
    #[msg("Escrow is not in Escrowed state.")]
    InvalidEscrowState,
    #[msg("Rating must be between 1 and 5.")]
    InvalidRating,
    #[msg("Trial window has not expired yet.")]
    TrialWindowActive,
    #[msg("Trial window has already expired.")]
    TrialWindowExpired,
    #[msg("Refund is blocked because the service has already been used.")]
    RefundBlockedAfterUse,
    #[msg("Purchase has already been marked as used.")]
    AlreadyUsed,
    #[msg("Purchase does not currently have active access.")]
    AccessDenied,
    #[msg("Only the configured admin can perform this action.")]
    UnauthorizedAdmin,
    #[msg("Only the listing creator can perform this action.")]
    UnauthorizedCreator,
    #[msg("Only the escrow buyer can perform this action.")]
    UnauthorizedBuyer,
    #[msg("Only the configured oracle can perform this action.")]
    UnauthorizedOracle,
    #[msg("Buyer account does not match the escrow buyer.")]
    InvalidBuyer,
    #[msg("Token account owner does not match the expected signer.")]
    InvalidTokenOwner,
    #[msg("Builder token account must be owned by the listing creator.")]
    InvalidBuilderTokenAccount,
    #[msg("Treasury token account must be owned by the configured treasury.")]
    InvalidTreasuryTokenAccount,
    #[msg("Vault authority does not match the program vault authority PDA.")]
    InvalidVaultAuthority,
    #[msg("Vault token balance is less than the locked escrow amount.")]
    InsufficientVaultBalance,
    #[msg("Arithmetic overflow or underflow occurred.")]
    MathOverflow,
}
