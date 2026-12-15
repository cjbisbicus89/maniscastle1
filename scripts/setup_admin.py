#!/usr/bin/env python3
import sys
sys.path.insert(0, '/home/frappe/frappe-bench/apps/frappe')

import frappe

# Initialize frappe
frappe.init(site='frutossecos.erp', sites_path='/home/frappe/frappe-bench/sites')
frappe.connect()

print(f"Connected to site: {frappe.local.site}")

# Check if Administrator exists
try:
    admin_user = frappe.get_doc('User', 'Administrator')
    print(f"Administrator exists: {admin_user.name}")
    
    # Update password
    from frappe.utils.password import update_password
    update_password('Administrator', 'admin')
    print("Password updated to 'admin'")
    
except frappe.DoesNotExistError:
    print("Administrator does not exist, creating...")
    
    # Create Administrator user
    user = frappe.get_doc({
        'doctype': 'User',
        'name': 'Administrator',
        'email': 'administrator@frutossecos.com',
        'first_name': 'Administrator',
        'enabled': 1,
        'user_type': 'System User',
    })
    user.insert(ignore_permissions=True, ignore_if_duplicate=True)
    
    # Set password
    from frappe.utils.password import update_password
    update_password('Administrator', 'admin')
    
    # Add System Manager role
    user.add_roles('System Manager')
    
    print(f"Administrator created with password 'admin'")

frappe.db.commit()
print("Changes committed to database")

frappe.destroy()
print("Done!")
